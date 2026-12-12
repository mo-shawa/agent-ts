import { expect, test } from 'bun:test'
import path from 'node:path'
import type { Part } from '@google/genai'
import { runAgent } from '../src/agent'

const root = path.resolve(import.meta.dir, '../src/examples/calculator')

test('returns every tool result in order before asking for the final answer', async () => {
	const messages: (string | Part[])[] = []
	const answer = await runAgent(
		'What files are here?',
		root,
		async (message) => {
			messages.push(message)
			if (typeof message === 'string') {
				return {
					functionCalls: [
						{ id: 'a', name: 'inspect' },
						{ id: 'b', name: 'inspect', args: { path: 'main.ts' } }
					]
				}
			}
			return { text: 'A calculator.' }
		}
	)
	expect(answer).toBe('A calculator.')
	expect(messages).toHaveLength(2)
	expect(messages[0]).toBe('What files are here?')
	const results = messages[1]
	if (!Array.isArray(results)) throw Error('Expected tool results')
	expect(results.map((p) => p.functionResponse?.id)).toEqual(['a', 'b'])
	expect(results[0].functionResponse?.response?.output).toContain('main.ts')
	expect(results[1].functionResponse?.response?.output).toContain(
		'new Calculator'
	)
})

test('refuses malformed, outside and unregistered actions', async () => {
	await runAgent('Read', root, async (message) => {
		if (typeof message === 'string')
			return {
				functionCalls: [
					{ name: 'inspect', args: { path: 1 } },
					{ name: 'inspect', args: { path: '../outside.ts' } },
					{ name: 'writeFile' },
					{ name: 'runTsFile' }
				]
			}
		expect(message).toHaveLength(4)
		for (const part of message)
			expect(part.functionResponse?.response?.error).toBeTruthy()
		return { text: 'Refused' }
	})
})

test('stops on an empty response or repeated calls', async () => {
	await expect(runAgent('Empty', root, async () => ({}))).rejects.toThrow(
		'no answer'
	)
	let turns = 0
	await expect(
		runAgent('Loop', root, async () => {
			turns++
			return { functionCalls: [{ name: 'inspect' }] }
		})
	).rejects.toThrow('limit')
	expect(turns).toBe(20)
})
