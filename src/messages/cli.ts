export function brief(): string {
  return 'Use --help to list every command, or init to set ttheme up'
}

export function unknownOption(name: string): string {
  return `unknown option '${name}'`
}

export function unknownCommand(name: string): string {
  return `unknown command '${name}'`
}

export function namePalette(worn: string | undefined): string {
  return `name a palette${worn ? `, this tab shows ${worn}` : ''}`
}

export function sharingWorn(worn: string): string {
  return `Sharing ${worn}, the palette this tab shows`
}

export function choiceNotTaken(flag: string, choices: readonly string[], value: string): string {
  return `--${flag} takes one of ${choices.join(', ')}, not ${value}`
}

export function missingArgument(argument: string | undefined): string {
  return `missing ${argument}`
}

export function tooManyArguments(extra: readonly string[]): string {
  return `too many arguments: ${extra.join(' ')}`
}

export function runsInShell(initCommand: string): string {
  return `runs in the shell layer, open a new tab once \`${initCommand}\` has wired it`
}

export function connectionStopped(): string {
  return 'the connection stopped before the answer ended, try again'
}

export function usageOfVerb(verb: string, message: string, help: string): string {
  return `ttheme ${verb}: ${message}\n\n${help}`
}

export function usageOfCli(message: string): string {
  return `ttheme: ${message}, see \`ttheme help\``
}

export function problemLine(path: string | undefined, problem: string): string {
  return `  ${path ? `${path}: ` : ''}${problem}`
}

export function failed(verb: string | undefined, text: string, problems: readonly string[], crashed: boolean): string {
  return [
    `\nttheme${verb ? ` ${verb}` : ''}: ${text}`,
    ...problems.map((line) => `\n${line}`),
    ...(crashed ? ['\nReport a bug with the output of `ttheme info`'] : []),
  ].join('')
}
