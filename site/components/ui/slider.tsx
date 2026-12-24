function Slider({ track, ...props }: Omit<JSX.HtmlInputTag, 'class' | 'style' | 'type'> & { track: string }) {
  return <input type="range" data-slot="slider" style={`--track:${track}`} {...props} />
}

export { Slider }
