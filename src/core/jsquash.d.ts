declare namespace EmscriptenWasm {
  type ModuleFactory<T extends Module = Module> = <Overrides>(moduleOverrides?: Overrides) => Promise<T>

  interface Module {
    noInitialRun?: boolean
  }
}

interface ImageData {
  readonly width: number
  readonly height: number
  readonly data: Uint8ClampedArray
}
