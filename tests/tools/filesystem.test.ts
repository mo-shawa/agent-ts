import { afterAll, expect, test } from 'bun:test'
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import inspect from '../../src/tools/filesystem/inspect'
import writeFile from '../../src/tools/filesystem/writeFile'

const fixture = mkdtempSync(path.join(tmpdir(), 'calculator-'))
const root = path.join(fixture, 'project')
const sibling = path.join(fixture, 'project-other')
mkdirSync(path.join(root, 'pkg'), { recursive: true })
mkdirSync(sibling)
symlinkSync(sibling, path.join(root, 'link'), 'dir')
afterAll(() => rmSync(fixture, { recursive: true }))

test('creates and overwrites a file, lists just the requested directory and reads the result', async () => {
	expect(writeFile(root, 'pkg/note', 'old')).toContain('Successfully wrote')
	expect(writeFile(root, 'pkg/note', 'hello')).toContain('5 characters')
	expect(await inspect(root, 'pkg/note')).toBe('hello')
	expect(await inspect(root, 'pkg')).toBe(
		'- note: file_size=5 bytes, is_dir=false\n'
	)
	expect(await inspect(root)).toContain('is_dir=true')
	expect(await inspect(root)).not.toContain('note')
})

test('truncates only past the limit', async () => {
	for (const n of [10000, 10001]) {
		writeFile(root, 'text', 'x'.repeat(n))
		expect(await inspect(root, 'text')).toBe(
			'x'.repeat(10000) +
				(n > 10000 ? '[...File "text" truncated at 10000 characters]' : '')
		)
	}
})

test('counts Unicode characters without splitting the last one', async () => {
	const text = '🌊'.repeat(10000)
	writeFile(root, 'waves', `${text}x`)
	expect(await inspect(root, 'waves')).toBe(
		`${text}[...File "waves" truncated at 10000 characters]`
	)
})

test('rejects absolute paths, sibling prefixes and links out of the project', async () => {
	writeFile(sibling, 'out', 'unchanged')
	for (const name of [
		path.join(sibling, 'out'),
		'../project-other/out',
		'link/out'
	]) {
		expect(writeFile(root, name, 'oops')).toContain('outside the permitted')
		await expect(inspect(root, name)).rejects.toThrow('outside the permitted')
		await expect(inspect(root, path.dirname(name))).rejects.toThrow(
			'outside the permitted'
		)
	}
	expect(readFileSync(path.join(sibling, 'out'), 'utf8')).toBe('unchanged')
})

test('missing project paths surface errors', async () => {
	await expect(inspect(root, 'missing')).rejects.toThrow('ENOENT')
})
