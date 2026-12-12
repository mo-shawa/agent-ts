import { lstatSync, realpathSync } from 'node:fs'
import path from 'node:path'

export function validatePathInWorkingDirectory(
	workingDirectory: string,
	childPath: string
) {
	const outside = new Error(
		`Cannot access "${childPath}" outside the permitted working directory`
	)
	if (path.isAbsolute(childPath)) throw outside

	// Check every component, including an existing link at a proposed write destination.
	let current = realpathSync(workingDirectory)
	for (const part of path.normalize(childPath).split(path.sep)) {
		if (part === '..') throw outside
		current = path.join(current, part)
		if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
			throw outside
	}
	return current
}

export function handleError(error: unknown) {
	return error instanceof Error ? `Error: ${error.message}` : String(error)
}
