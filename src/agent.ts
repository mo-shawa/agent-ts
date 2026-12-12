import type { FunctionCall, GenerateContentResponse, Part } from '@google/genai'
import inspect from './tools/filesystem/inspect'
import { handleError } from './tools/utils'

type Reply = Partial<
	Pick<GenerateContentResponse, 'text' | 'functionCalls' | 'usageMetadata'>
>
type Send = (message: string | Part[]) => Promise<Reply>

const maxTurns = 20

async function answerCall(
	root: string,
	{ id, name, args }: FunctionCall
): Promise<Part> {
	if (!name) throw Error('Missing tool name')
	try {
		if (name !== 'inspect') throw Error(`Unknown tool: ${name}`)
		const target = args?.path ?? '.'
		if (typeof target !== 'string') throw Error('Expected a relative path')
		const output = await inspect(root, target)
		return { functionResponse: { name, id, response: { output } } }
	} catch (error) {
		return {
			functionResponse: { name, id, response: { error: handleError(error) } }
		}
	}
}

export async function runAgent(
	prompt: string,
	root: string,
	send: Send,
	verbose = false
) {
	let message: string | Part[] = prompt
	for (let turn = 0; turn < maxTurns; turn++) {
		const reply = await send(message)
		if (verbose && reply.usageMetadata) {
			const { promptTokenCount, candidatesTokenCount } = reply.usageMetadata
			console.log(
				`Prompt tokens: ${promptTokenCount}, response tokens: ${candidatesTokenCount}`
			)
		}
		const calls = reply.functionCalls
		if (!calls?.length) {
			if (!reply.text?.trim())
				throw Error('Model returned no answer or tool calls')
			return reply.text
		}
		if (verbose) {
			for (const call of calls)
				console.log(`${call.name}(${JSON.stringify(call.args ?? {})})`)
		}
		message = await Promise.all(calls.map((call) => answerCall(root, call)))
	}
	throw Error(`Reached the ${maxTurns}-turn limit without an answer`)
}
