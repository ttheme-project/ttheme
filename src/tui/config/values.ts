import { SHARED_SETTINGS } from '../../store/wiring.ts'
import { defaultOf, type Field, type Name } from './fields.ts'

export class Values {
  private readonly fields: readonly Field[]
  private readonly kept = new Map<Name, string>()
  private readonly edits = new Map<Name, string>()
  private readonly locks: ReadonlySet<Name>

  constructor(
    fields: readonly Field[],
    saved: (name: Name) => string | undefined,
    held: readonly string[] = [],
    env: Record<string, string | undefined> = {},
  ) {
    this.fields = fields
    this.locks = new Set(
      fields.flatMap((field) =>
        held.includes(field.name) && !(SHARED_SETTINGS as readonly string[]).includes(field.name) ? [field.name] : [],
      ),
    )

    for (const field of fields) {
      this.kept.set(field.name, field.read(this.locks.has(field.name) ? env[field.name] : saved(field.name)))
    }
  }

  saved(field: Field): string {
    return this.kept.get(field.name) ?? defaultOf(field)
  }

  value(field: Field): string {
    return this.edits.get(field.name) ?? this.saved(field)
  }

  locked(field: Field): boolean {
    return this.locks.has(field.name)
  }

  standard(field: Field): boolean {
    return this.value(field) === defaultOf(field)
  }

  set(field: Field, value: string): boolean {
    if (this.locked(field) || value === this.value(field)) {
      return false
    }

    if (value === this.saved(field)) {
      this.edits.delete(field.name)
    } else {
      this.edits.set(field.name, value)
    }

    return true
  }

  all(): ReadonlyMap<Name, string> {
    return new Map(this.fields.map((field) => [field.name, this.value(field)]))
  }

  restore(values: ReadonlyMap<Name, string>): void {
    for (const field of this.fields) {
      this.set(field, values.get(field.name) ?? this.value(field))
    }
  }

  changed(field: Field): boolean {
    return this.edits.has(field.name)
  }

  dirty(): boolean {
    return this.edits.size > 0
  }

  count(): number {
    return this.edits.size
  }

  pairs(): [Name, string][] {
    return this.fields.flatMap((field) => {
      const value = this.edits.get(field.name)

      return value === undefined ? [] : [[field.name, value]]
    })
  }

  commit(names?: ReadonlySet<Name>): void {
    for (const [name, value] of this.edits) {
      if (names === undefined || names.has(name)) {
        this.kept.set(name, value)
        this.edits.delete(name)
      }
    }
  }

  discard(): void {
    this.edits.clear()
  }
}
