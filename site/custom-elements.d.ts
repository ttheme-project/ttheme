declare namespace JSX {
  interface HtmlLinkTag {
    onload?: undefined | string
    imagesrcset?: undefined | string
    imagesizes?: undefined | string
  }

  interface HtmlImageTag {
    sizes?: undefined | string
  }

  interface IntrinsicElements {
    'browse-marketplaces': HtmlTag
    'browse-works': HtmlTag
    'cast-search': HtmlTag
    'docs-page': HtmlTag
    'facet-ground': HtmlTag
    'feature-tour': HtmlTag
    'footer-edges': HtmlTag
    'in-view': HtmlTag
    'kaomoji-rain': HtmlTag
    'lead-showcase': HtmlTag
    'mark-mouth': HtmlTag
    'marketplace-workspace': HtmlTag
    'mode-switch': HtmlTag
    'nav-notch': HtmlTag
    'palette-builder': HtmlTag
    'pill-train': HtmlTag
    'pins-player': HtmlTag
    'route-progress': HtmlTag
    'scroll-bar': HtmlTag
    'site-menus': HtmlTag
    'site-search': HtmlTag
    'sparkle-burst': HtmlTag
    'work-page': HtmlTag
  }
}
