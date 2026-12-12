import { lstatSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { validatePathInWorkingDirectory } from '../utils'

const limit = 10_000

/** Inspect one project path. Directories list their immediate children. */
export default async function inspect(root: string, name = '.') {
	const target = validatePathInWorkingDirectory(root, name)
	const stats = lstatSync(target)
	if (stats.isDirectory()) {
		return readdirSync(target)
			.map((child) => {
				const info = lstatSync(path.join(target, child))
				return `- ${child}: file_size=${info.size} bytes, is_dir=${info.isDirectory()}\n`
			})
			.join('')
	}
	if (!stats.isFile()) throw Error(`Not a regular file: "${name}"`)
	// A UTF-8 character occupies at most four bytes. Read one extra to detect truncation.
	const text = await Bun.file(target)
		.slice(0, 4 * (limit + 1))
		.text()
	const chars = Array.from(text)
	if (chars.length <= limit) return text
	return `${chars.slice(0, limit).join('')}[...File "${name}" truncated at ${limit} characters]`
}
