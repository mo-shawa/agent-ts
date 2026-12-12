import path from 'node:path'
import { parseArgs } from 'node:util'
import { GoogleGenAI, Type } from '@google/genai'
import { runAgent } from './agent'
import { handleError } from './tools/utils'

const inspectTool = {
	name: 'inspect',
	description:
		'Read a file or list a directory. The default path is the calculator root.',
	parameters: {
		type: Type.OBJECT,
		properties: { path: { type: Type.STRING } }
	}
}

async function main() {
	const { values, positionals } = parseArgs({
		args: Bun.argv.slice(2),
		options: { verbose: { type: 'boolean' } },
		allowPositionals: true
	})
	const prompt = positionals.join(' ').trim()
	if (!prompt) throw Error('Usage: bun src/index.ts [--verbose] "<question>"')
	const apiKey = process.env.GEMINI_API_KEY
	if (!apiKey) throw Error('Set GEMINI_API_KEY to run the agent')

	const client = new GoogleGenAI({ apiKey })
	const chat = client.chats.create({
		model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
		config: {
			systemInstruction:
				'Answer questions about the calculator using the files you inspect. Use relative paths.',
			tools: [{ functionDeclarations: [inspectTool] }]
		}
	})
	const root = path.join(import.meta.dir, 'examples/calculator')
	console.log(
		await runAgent(
			prompt,
			root,
			(message) => chat.sendMessage({ message }),
			values.verbose
		)
	)
}

try {
	await main()
} catch (error) {
	console.error(handleError(error))
	process.exitCode = 1
}
