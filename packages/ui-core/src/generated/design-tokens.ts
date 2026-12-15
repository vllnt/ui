/* This file is generated from packages/design. Do not edit directly. */

import type { ComponentContracts } from "../contract";
import {
  nativeColorTokens,
  nativeGlassTokens,
  nativeMotionTokens,
  nativeRadiusTokens,
  nativeSpacingTokens,
  nativeTypographyTokens,
  type SemanticColorName,
} from "./native-tokens";

export const designTokens = {
  "$schema": "./tokens.schema.json",
  "name": "VLLNT UI",
  "version": "0.4.0",
  "source": {
    "guide": "../../DESIGN.md",
    "theme": "../ui/themes/default.css"
  },
  "color": {
    "format": "oklch-channel",
    "semantic": {
      "background": {
        "cssVariable": "--background",
        "light": "1 0 0",
        "dark": "0 0 0",
        "role": "Page and app surface"
      },
      "foreground": {
        "cssVariable": "--foreground",
        "light": "0 0 0",
        "dark": "1 0 0",
        "role": "Primary text and icon color"
      },
      "card": {
        "cssVariable": "--card",
        "light": "1 0 0",
        "dark": "0 0 0",
        "role": "Card and contained surface"
      },
      "cardForeground": {
        "cssVariable": "--card-foreground",
        "light": "0 0 0",
        "dark": "1 0 0",
        "role": "Text on card surfaces"
      },
      "popover": {
        "cssVariable": "--popover",
        "light": "1 0 0",
        "dark": "0 0 0",
        "role": "Popover, menu, and floating surface"
      },
      "popoverForeground": {
        "cssVariable": "--popover-foreground",
        "light": "0 0 0",
        "dark": "0.9461 0 0",
        "role": "Text on popover surfaces"
      },
      "primary": {
        "cssVariable": "--primary",
        "light": "0 0 0",
        "dark": "1 0 0",
        "role": "Primary action surface"
      },
      "primaryForeground": {
        "cssVariable": "--primary-foreground",
        "light": "1 0 0",
        "dark": "0 0 0",
        "role": "Text on primary action surfaces"
      },
      "secondary": {
        "cssVariable": "--secondary",
        "light": "0.9703 0 0",
        "dark": "0.2686 0 0",
        "role": "Secondary action surface"
      },
      "secondaryForeground": {
        "cssVariable": "--secondary-foreground",
        "light": "0.2044 0 0",
        "dark": "0.9461 0 0",
        "role": "Text on secondary action surfaces"
      },
      "muted": {
        "cssVariable": "--muted",
        "light": "0.9703 0 0",
        "dark": "0 0 0",
        "role": "Subtle surface"
      },
      "mutedForeground": {
        "cssVariable": "--muted-foreground",
        "light": "0.525 0 0",
        "dark": "0.7153 0 0",
        "role": "Secondary text"
      },
      "accent": {
        "cssVariable": "--accent",
        "light": "0.9703 0 0",
        "dark": "0.2686 0 0",
        "role": "Hover and active surface"
      },
      "accentForeground": {
        "cssVariable": "--accent-foreground",
        "light": "0.2044 0 0",
        "dark": "0.9461 0 0",
        "role": "Text on accent surfaces"
      },
      "destructive": {
        "cssVariable": "--destructive",
        "light": "0.55 0.2078 25.326",
        "dark": "0.7 0.18 25.721",
        "role": "Destructive action and error surface"
      },
      "destructiveForeground": {
        "cssVariable": "--destructive-foreground",
        "light": "0.9848 0 0",
        "dark": "0.2044 0 0",
        "role": "Text on destructive surfaces"
      },
      "success": {
        "cssVariable": "--success",
        "light": "0.5 0.11 155",
        "dark": "0.78 0.16 155",
        "role": "Success fill and success text"
      },
      "successForeground": {
        "cssVariable": "--success-foreground",
        "light": "0.9848 0 0",
        "dark": "0.2044 0 0",
        "role": "Text on success surfaces"
      },
      "warning": {
        "cssVariable": "--warning",
        "light": "0.5 0.085 70",
        "dark": "0.82 0.15 85",
        "role": "Warning fill and warning text"
      },
      "warningForeground": {
        "cssVariable": "--warning-foreground",
        "light": "0.9848 0 0",
        "dark": "0.2044 0 0",
        "role": "Text on warning surfaces"
      },
      "info": {
        "cssVariable": "--info",
        "light": "0.5 0.15 255",
        "dark": "0.74 0.12 245",
        "role": "Informational fill and informational text"
      },
      "infoForeground": {
        "cssVariable": "--info-foreground",
        "light": "0.9848 0 0",
        "dark": "0.2044 0 0",
        "role": "Text on info surfaces"
      },
      "diffAdded": {
        "cssVariable": "--diff-added",
        "light": "0.94 0.04 150",
        "dark": "0.26 0.05 150",
        "role": "Added-line surface in diffs (text on it uses foreground)"
      },
      "diffRemoved": {
        "cssVariable": "--diff-removed",
        "light": "0.94 0.03 25",
        "dark": "0.26 0.055 25",
        "role": "Removed-line surface in diffs (text on it uses foreground)"
      },
      "border": {
        "cssVariable": "--border",
        "light": "0.9219 0 0",
        "dark": "0.2686 0 0",
        "role": "Hairline divider"
      },
      "input": {
        "cssVariable": "--input",
        "light": "0.6167 0 0",
        "dark": "0.5208 0 0",
        "role": "Form-control boundary (3:1 against background, card, popover)"
      },
      "ring": {
        "cssVariable": "--ring",
        "light": "0.1445 0 0",
        "dark": "0.8697 0 0",
        "role": "Focus ring"
      },
      "sidebar": {
        "cssVariable": "--sidebar",
        "light": "0.9848 0 0",
        "dark": "0 0 0",
        "role": "Sidebar and rail surface"
      },
      "pill": {
        "cssVariable": "--pill",
        "light": "0.9703 0 0",
        "dark": "0 0 0",
        "role": "Fill of a pill: inline code and small tags"
      },
      "pillBorder": {
        "cssVariable": "--pill-border",
        "light": "0.9219 0 0",
        "dark": "0.2686 0 0",
        "role": "1px border of a pill"
      },
      "composerBorder": {
        "cssVariable": "--composer-border",
        "light": "0.8699 0 0",
        "dark": "0.285 0 0",
        "role": "Border of a composer, the message input box"
      },
      "statusNeedsYou": {
        "cssVariable": "--status-needs-you",
        "light": "0.554 0.135 66.44",
        "dark": "0.795 0.162 86.05",
        "role": "Status mark: waiting for the person (yellow). A mark, not text"
      },
      "statusUnread": {
        "cssVariable": "--status-unread",
        "light": "0.546 0.215 262.88",
        "dark": "0.623 0.188 259.81",
        "role": "Status mark: unread (blue). A mark, not text"
      },
      "statusFailed": {
        "cssVariable": "--status-failed",
        "light": "0.577 0.215 27.33",
        "dark": "0.637 0.208 25.33",
        "role": "Status mark: failed (red). A mark, not text; red text uses destructive"
      },
      "statusDone": {
        "cssVariable": "--status-done",
        "light": "0.527 0.137 150.07",
        "dark": "0.723 0.219 149.58",
        "role": "Status mark: done (green). A mark, not text"
      },
      "statusRing": {
        "cssVariable": "--status-ring",
        "light": "0.556 0 0",
        "dark": "0.715 0 0",
        "role": "Status mark: idle ring (grey). A mark, not text"
      }
    },
    "glass-border": {
      "light": "#00000024",
      "dark": "#FFFFFF2E",
      "role": "Hairline of a glass surface, with alpha. Material token material.glass.hairline points at it"
    },
    "border-strong": {
      "light": "0.9219 0 0",
      "dark": "0.3485 0 0",
      "role": "Brighter hairline of the top depth steps, depth.z-3 (floating) and depth.z-4 (modal). Light equals border; dark is #3a3a3a, one step above border, on the pure black surface"
    },
    "glass-input": {
      "light": "0.4423 0 0",
      "dark": "0.7763 0 0",
      "role": "Control boundary inside a glass surface (3:1 against the glass over a white, black or mid backdrop). Replaces input within glass"
    },
    "glass-muted-foreground": {
      "light": "0.3446 0 0",
      "dark": "0.8975 0 0",
      "role": "Secondary text inside a glass surface (4.5:1 against the glass over a white, black or mid backdrop). Replaces muted-foreground within glass"
    },
    "badge-label": {
      "danger": {
        "value": "{color.destructive}",
        "role": "Penpot name for a danger Badge label colour. Web code reads the destructive role directly"
      },
      "info": {
        "value": "{color.info}",
        "role": "Penpot name for an info Badge label colour. Web code reads the info role directly"
      },
      "success": {
        "value": "{color.success}",
        "role": "Penpot name for a success Badge label colour. Web code reads the success role directly"
      },
      "warning": {
        "value": "{color.warning}",
        "role": "Penpot name for a warning Badge label colour. Web code reads the warning role directly"
      }
    }
  },
  "brand": {
    "status": {
      "candidate": {
        "light": {
          "value": "{color.info}",
          "role": "Roadmap status: candidate (light)"
        },
        "dark": {
          "value": "{color.info}",
          "role": "Roadmap status: candidate (dark)"
        }
      },
      "deprecated": {
        "light": {
          "value": "{color.warning}",
          "role": "Roadmap status: deprecated (light)"
        },
        "dark": {
          "value": "{color.warning}",
          "role": "Roadmap status: deprecated (dark)"
        }
      },
      "implemented": {
        "light": {
          "value": "{color.success}",
          "role": "Roadmap status: implemented (light)"
        },
        "dark": {
          "value": "{color.success}",
          "role": "Roadmap status: implemented (dark)"
        }
      },
      "planned": {
        "light": {
          "value": "{color.muted-foreground}",
          "role": "Roadmap status: planned (light)"
        },
        "dark": {
          "value": "{color.muted-foreground}",
          "role": "Roadmap status: planned (dark)"
        }
      },
      "unsupported": {
        "light": {
          "value": "{color.destructive}",
          "role": "Roadmap status: unsupported (light)"
        },
        "dark": {
          "value": "{color.destructive}",
          "role": "Roadmap status: unsupported (dark)"
        }
      }
    }
  },
  "typography": {
    "fontFamily": {
      "sans": {
        "cssVariable": "--font-sans",
        "value": "'JetBrains Mono', ui-monospace, \"SF Mono\", SFMono-Regular, Menlo, Consolas, \"Liberation Mono\", monospace",
        "role": "Body + UI text. A monospace stack; no font file is shipped, so the app loads JetBrains Mono or the system face shows"
      },
      "display": {
        "cssVariable": "--font-display",
        "value": "var(--font-sans)",
        "role": "Heading + Display face — override per theme for a brand type identity (defaults to sans)"
      },
      "mono": {
        "cssVariable": "--font-mono",
        "value": "'JetBrains Mono', ui-monospace, \"SF Mono\", SFMono-Regular, Menlo, Consolas, \"Liberation Mono\", monospace",
        "role": "Code + tabular"
      }
    },
    "fontWeight": {
      "heading": {
        "cssVariable": "--font-weight-heading",
        "value": 500,
        "role": "Heading primitive weight — theme-overridable"
      },
      "display": {
        "cssVariable": "--font-weight-display",
        "value": 600,
        "role": "Display primitive weight — theme-overridable"
      },
      "body": {
        "value": 400
      },
      "caption": {
        "value": 400
      },
      "label": {
        "cssVariable": "--font-weight-label",
        "value": 500,
        "role": "Label weight — theme-overridable"
      }
    },
    "scale": {
      "display": {
        "cssVariable": "--font-size-display",
        "fontSize": "1.75rem",
        "lineHeight": "1.1",
        "lineHeightCssVariable": "--line-height-display"
      },
      "h1": {
        "cssVariable": "--font-size-h1",
        "fontSize": "1.25rem",
        "lineHeight": "1.3",
        "lineHeightCssVariable": "--line-height-h1"
      },
      "h2": {
        "cssVariable": "--font-size-h2",
        "fontSize": "0.875rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-h2"
      },
      "h3": {
        "cssVariable": "--font-size-h3",
        "fontSize": "0.8125rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-h3"
      },
      "h4": {
        "cssVariable": "--font-size-h4",
        "fontSize": "0.8125rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-h4"
      },
      "h5": {
        "cssVariable": "--font-size-h5",
        "fontSize": "0.8125rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-h5"
      },
      "h6": {
        "cssVariable": "--font-size-h6",
        "fontSize": "0.8125rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-h6"
      },
      "bodyLarge": {
        "cssVariable": "--font-size-body-lg",
        "fontSize": "0.9375rem",
        "lineHeight": "1.6",
        "lineHeightCssVariable": "--line-height-body-lg"
      },
      "body": {
        "cssVariable": "--font-size-body",
        "fontSize": "0.875rem",
        "lineHeight": "1.5",
        "lineHeightCssVariable": "--line-height-body"
      },
      "bodySmall": {
        "cssVariable": "--font-size-body-sm",
        "fontSize": "0.8125rem",
        "lineHeight": "1.45",
        "lineHeightCssVariable": "--line-height-body-sm"
      },
      "caption": {
        "cssVariable": "--font-size-caption",
        "fontSize": "0.75rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-caption"
      },
      "label": {
        "cssVariable": "--font-size-label",
        "fontSize": "0.6875rem",
        "lineHeight": "1.4",
        "lineHeightCssVariable": "--line-height-label"
      }
    },
    "scales": {
      "marketing": {
        "role": "Larger headings for marketing pages. Set data-type-scale=\"marketing\" on the root or on a wrapper; each step grows with the viewport between the min and max widths. Headings and Display only: body, caption and label keep the app scale. Portals keep the app scale only when the attribute is on a wrapper; on the root they scale too. Put widgets that must stay dense outside the wrapper, or set the type variables inline",
        "viewport": {
          "min": 390,
          "max": 1280
        },
        "lineHeight": "1.2",
        "fontWeight": {
          "heading": 600
        },
        "scale": {
          "display": {
            "min": "2.25rem",
            "max": "3.75rem"
          },
          "h1": {
            "min": "2rem",
            "max": "3rem"
          },
          "h2": {
            "min": "1.625rem",
            "max": "2.25rem"
          },
          "h3": {
            "min": "1.375rem",
            "max": "1.875rem"
          },
          "h4": {
            "min": "1.25rem",
            "max": "1.5rem"
          }
        }
      }
    }
  },
  "spacing": {
    "unit": "4px",
    "scale": {
      "1": "0.25rem",
      "2": "0.5rem",
      "3": "0.75rem",
      "4": "1rem",
      "5": "1.25rem",
      "6": "1.5rem",
      "8": "2rem",
      "10": "2.5rem",
      "12": "3rem",
      "16": "4rem",
      "24": "6rem"
    },
    "page-gutter": {
      "value": "{spacing.5}",
      "role": "Horizontal page padding below 768 px (20)"
    },
    "page-gutter-tablet": {
      "value": "{spacing.12}",
      "role": "Horizontal page padding from 768 px (48)"
    },
    "page-gutter-desktop": {
      "value": "{spacing.24}",
      "role": "Horizontal page padding from 1200 px (96)"
    }
  },
  "radius": {
    "none": "0",
    "sm": "0.25rem",
    "md": "0.5rem",
    "lg": "0.75rem",
    "xl": "1rem",
    "full": "9999px",
    "control": "0.25rem",
    "surface": "0.375rem"
  },
  "size": {
    "control-xs": {
      "value": "2rem",
      "coarse": "{size.target.min}",
      "role": "Extra-small control height (32). Under a coarse pointer it rises to size.target.min"
    },
    "measure-narrow": {
      "value": "30rem",
      "role": "Narrow text column width (480), for rich text in a tight container"
    },
    "measure-prose": {
      "value": "45rem",
      "role": "Prose text column width (720), for lead copy and descriptions"
    },
    "page-max": {
      "value": "90rem",
      "role": "Maximum width of the page column (1440), centred; the gutters above are its side padding"
    },
    "target": {
      "min": {
        "value": "2.75rem",
        "role": "Minimum touch target (44); equals size.target.touch. Interactive controls reach it under a coarse pointer"
      },
      "pointer": {
        "value": "1.5rem",
        "role": "Minimum pointer target (24), WCAG 2.2 SC 2.5.8. The hit area under a fine pointer"
      },
      "touch": {
        "value": "2.75rem",
        "role": "Touch target (44), Apple HIG and WCAG 2.2 SC 2.5.5. The hit area under a coarse pointer and on native"
      },
      "spatial": {
        "value": "3.75rem",
        "role": "Spatial target (60), visionOS guidance for gaze targets. Set by hand with data-input=\"spatial\""
      }
    }
  },
  "opacity": {
    "grain": {
      "value": "1",
      "role": "Opacity of a Surface grain layer when grain is on. Grain is opt-in; 0 hides it"
    },
    "contact": {
      "value": "1",
      "role": "Opacity of a Surface contact-shadow layer. 0 hides it"
    }
  },
  "elevation": {
    "none": "none",
    "sm": "0 1px 2px rgba(0, 0, 0, 0.05)",
    "md": "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
    "lg": "0 10px 15px -3px rgba(0, 0, 0, 0.1)"
  },
  "shadow": {
    "raised": {
      "role": "Shadow of a raised surface, the lowest step. None: depth is a border and a surface step, not a shadow",
      "light": [],
      "dark": []
    },
    "overlay": {
      "role": "Shadow of an overlay: dialog, command palette, popover, tooltip. None: an overlay is a solid surface with a border",
      "light": [],
      "dark": []
    },
    "floating": {
      "role": "Shadow of a floating surface, the highest step. None: a floating surface is a solid surface with a border",
      "light": [],
      "dark": []
    },
    "glass": {
      "role": "Two-layer shadow of a glass part: bars, panels, cards, chips",
      "light": [
        {
          "offsetX": "0",
          "offsetY": "1",
          "blur": "2",
          "spread": "0",
          "color": "#0000000D",
          "inset": false
        },
        {
          "offsetX": "0",
          "offsetY": "4",
          "blur": "14",
          "spread": "0",
          "color": "#0000000F",
          "inset": false
        }
      ],
      "dark": [
        {
          "offsetX": "0",
          "offsetY": "1",
          "blur": "2",
          "spread": "0",
          "color": "#00000066",
          "inset": false
        },
        {
          "offsetX": "0",
          "offsetY": "4",
          "blur": "14",
          "spread": "0",
          "color": "#0000004D",
          "inset": false
        }
      ]
    },
    "glass-floating": {
      "role": "Stronger two-layer shadow of a floating glass part: docks, menus, popovers, dialogs, sheets",
      "light": [
        {
          "offsetX": "0",
          "offsetY": "1",
          "blur": "2",
          "spread": "0",
          "color": "#00000014",
          "inset": false
        },
        {
          "offsetX": "0",
          "offsetY": "10",
          "blur": "28",
          "spread": "0",
          "color": "#0000001F",
          "inset": false
        }
      ],
      "dark": [
        {
          "offsetX": "0",
          "offsetY": "1",
          "blur": "2",
          "spread": "0",
          "color": "#00000080",
          "inset": false
        },
        {
          "offsetX": "0",
          "offsetY": "10",
          "blur": "28",
          "spread": "0",
          "color": "#00000080",
          "inset": false
        }
      ]
    }
  },
  "blur": {
    "glass": {
      "sm": {
        "value": "8px",
        "role": "Backdrop blur radius of a small glass layer: scrims, chips, tracks (8)"
      },
      "md": {
        "value": "12px",
        "role": "Backdrop blur radius of a medium glass layer: cards, overlays on content (12)"
      },
      "lg": {
        "value": "24px",
        "role": "Backdrop blur radius of the budget ceiling (24): no glass layer blurs more"
      },
      "default": {
        "value": "20px",
        "role": "Backdrop blur radius of a glass part: panels, bars, menus, dialogs (20). Mirrors the backgroundBlur 20 of the Penpot Glass board"
      }
    }
  },
  "material": {
    "glass": {
      "opacity": {
        "sm": {
          "value": "0.6",
          "role": "Glass tint opacity, step sm. Not for text-bearing surfaces"
        },
        "md": {
          "value": "0.72",
          "role": "Glass tint opacity, step md"
        },
        "lg": {
          "value": "0.82",
          "role": "Glass tint opacity, step lg. The floor for text on glass over a worst-case backdrop"
        },
        "xl": {
          "value": "0.9",
          "role": "Glass tint opacity, step xl: floating surfaces"
        },
        "default": {
          "value": "{material.glass.opacity.lg}",
          "role": "Glass tint opacity of a surface that does not pick a step"
        }
      },
      "tint": {
        "value": "{color.background}",
        "role": "Glass tint colour: the page background, drawn at a glass opacity"
      },
      "highlight": {
        "value": "{material.highlight.top}",
        "role": "1 px light line along the top edge of a glass surface"
      },
      "hairline": {
        "value": "{color.glass-border}",
        "role": "Border colour of a glass surface"
      },
      "tint-top": {
        "light": "#FFFFFFA3",
        "dark": "#1C1C1CB2",
        "role": "Default glass tint, top stop. Foreground text only: no muted text, placeholder or control border. Dark is #1C1C1CB2, not the first recipe draft's #1C1C1CAF, so foreground text keeps 4.5:1 over a white backdrop (4.51:1, against 4.34:1)"
      },
      "tint-bottom": {
        "light": "#FFFFFF80",
        "dark": "#1414149C",
        "role": "Default glass tint, bottom stop. Dark is #1414149C, not the first recipe draft's #14141499, for the same reason"
      },
      "tint-dense-top": {
        "light": "#FFFFFFE6",
        "dark": "#121212E0",
        "role": "Dense glass tint, top stop: panels with body text, muted text, a placeholder or a control-identifying border"
      },
      "tint-dense-bottom": {
        "light": "#FFFFFFD6",
        "dark": "#121212D1",
        "role": "Dense glass tint, bottom stop"
      },
      "hairline-edge": {
        "light": "#00000014",
        "dark": "#FFFFFF1A",
        "role": "Outer 1 px edge of a glass part, ink 8% on light and white 10% on dark. Decorative only: a control border uses color.glass-input"
      },
      "sheen-opacity": {
        "light": "1",
        "dark": "0.17",
        "role": "Opacity of the white sheen drawn over the tint: the specular gradient and the inner highlight. Dark scales the light values by 0.17"
      }
    },
    "highlight": {
      "top": {
        "light": "#FFFFFFCC",
        "dark": "#FFFFFF2E",
        "role": "Top edge highlight of a glass surface, with alpha"
      }
    },
    "solid": {
      "material.glass.opacity.sm": "1",
      "material.glass.opacity.md": "1",
      "material.glass.opacity.lg": "1",
      "material.glass.opacity.xl": "1",
      "material.glass.tint": "{color.card}",
      "material.glass.highlight": "{color.border}",
      "material.glass.hairline": "{color.border}",
      "material.glass.tint-top": "{color.card}",
      "material.glass.tint-bottom": "{color.card}",
      "material.glass.tint-dense-top": "{color.card}",
      "material.glass.tint-dense-bottom": "{color.card}",
      "material.glass.hairline-edge": "{color.border}",
      "material.glass.sheen-opacity": "0",
      "shadow.glass": "{shadow.raised}",
      "shadow.glass-floating": "{shadow.floating}",
      "blur.glass.sm": "0px",
      "blur.glass.md": "0px",
      "blur.glass.lg": "0px",
      "blur.glass.default": "0px"
    }
  },
  "depth": {
    "z-0": {
      "border": {
        "value": "{color.border}",
        "role": "Depth step 0 (base) border: the hairline of the page and static content"
      },
      "surface": {
        "value": "{color.background}",
        "role": "Depth step 0 (base) surface: the page fill"
      },
      "offset": {
        "value": "0px",
        "role": "Depth step 0 (base) offset: flat, on the page"
      },
      "shadow": {
        "value": "none",
        "role": "Depth step 0 (base) shadow: none"
      },
      "tint": {
        "value": "{material.glass.opacity.default}",
        "role": "Depth step 0 (base) glass tint opacity"
      }
    },
    "z-1": {
      "border": {
        "value": "{color.border}",
        "role": "Depth step 1 (raised) border: the hairline of an interactive control at rest (button, input, chip, a card that acts)"
      },
      "surface": {
        "value": "{color.card}",
        "role": "Depth step 1 (raised) surface: the card fill"
      },
      "offset": {
        "value": "2px",
        "role": "Depth step 1 (raised) offset: raised surface"
      },
      "shadow": {
        "value": "{shadow.raised}",
        "role": "Depth step 1 (raised) shadow"
      },
      "tint": {
        "value": "{material.glass.opacity.default}",
        "role": "Depth step 1 (raised) glass tint opacity"
      }
    },
    "z-2": {
      "border": {
        "value": "{color.border}",
        "role": "Depth step 2 (overlay) border: the hairline of a popover, menu, dropdown, tooltip or dialog"
      },
      "surface": {
        "value": "{color.popover}",
        "role": "Depth step 2 (overlay) surface: the popover fill"
      },
      "offset": {
        "value": "8px",
        "role": "Depth step 2 (overlay) offset: overlay (dialog, popover, menu)"
      },
      "shadow": {
        "value": "{shadow.overlay}",
        "role": "Depth step 2 (overlay) shadow"
      },
      "tint": {
        "value": "{material.glass.opacity.default}",
        "role": "Depth step 2 (overlay) glass tint opacity"
      }
    },
    "z-3": {
      "border": {
        "value": "{color.border-strong}",
        "role": "Depth step 3 (floating) border: the brighter hairline of a sticky toolbar, dock or toast"
      },
      "surface": {
        "value": "{color.popover}",
        "role": "Depth step 3 (floating) surface: the popover fill"
      },
      "offset": {
        "value": "16px",
        "role": "Depth step 3 (floating) offset: floating surface (dock, floating bar)"
      },
      "shadow": {
        "value": "{shadow.floating}",
        "role": "Depth step 3 (floating) shadow"
      },
      "tint": {
        "value": "{material.glass.opacity.xl}",
        "role": "Depth step 3 (floating) glass tint opacity"
      }
    },
    "z-4": {
      "border": {
        "value": "{color.border-strong}",
        "role": "Depth step 4 (modal) border: the brighter hairline of the topmost surface, above a scrim"
      },
      "surface": {
        "value": "{color.popover}",
        "role": "Depth step 4 (modal) surface: the popover fill"
      },
      "offset": {
        "value": "32px",
        "role": "Depth step 4 (modal) offset: topmost surface"
      },
      "shadow": {
        "value": "{shadow.floating}",
        "role": "Depth step 4 (modal) shadow"
      },
      "tint": {
        "value": "{material.glass.opacity.xl}",
        "role": "Depth step 4 (modal) glass tint opacity"
      }
    }
  },
  "motion": {
    "duration": {
      "fast": "100ms",
      "base": "200ms",
      "slow": "300ms"
    },
    "easing": {
      "enter": "ease-out",
      "exit": "ease-in",
      "layout": "ease-in-out"
    },
    "press": {
      "duration": "{motion.duration.fast}",
      "easing": "{motion.easing.enter}",
      "role": "Pressed sink: scale 0.98 and down one depth step, ease-out. Under reduced motion the scale drops"
    },
    "raise": {
      "duration": "{motion.duration.base}",
      "easing": "{motion.easing.enter}",
      "role": "Hover or gaze raise and overlay entry, ease-out. An exit that plays it in reverse uses a data-[closed]: class"
    },
    "reducedMotion": "Collapse durations to 1ms or skip non-essential motion."
  },
  "deprecated": {
    "elevation.none": "Deprecated: no shadow; read depth.z-0.shadow. Stays for every 0.x release",
    "elevation.sm": "Deprecated: read shadow.raised. Stays for every 0.x release",
    "elevation.md": "Deprecated: read shadow.overlay. Stays for every 0.x release",
    "elevation.lg": "Deprecated: read shadow.overlay. Stays for every 0.x release"
  },
  "iconography": {
    "library": "lucide-react",
    "size": {
      "default": "1rem",
      "compact": "0.875rem",
      "large": "1.25rem"
    },
    "strokeWidth": 2,
    "color": "currentColor"
  },
  "themes": {
    "maia": {
      "label": "Maia",
      "description": "Maia product theme. It equals the core default and overrides nothing: the flat monochrome workbench look is the default. The theme is kept so data-theme=\"maia\" stays valid."
    },
    "paas": {
      "label": "PaaS",
      "description": "PaaS product theme: core neutral and status colours with JetBrains Mono for every face. Dark is the design default; light stays supported.",
      "defaultMode": "dark",
      "opacity": {
        "grain": "0",
        "contact": "0"
      },
      "typography": {
        "fontFamily": {
          "sans": "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          "display": "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          "mono": "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        }
      }
    }
  }
} as const;

export const componentContracts = {
  "$schema": "./component-contracts.schema.json",
  "version": "0.2.0",
  "components": {
    "badge": {
      "name": "Badge",
      "description": "A short, non-interactive label that tags or counts something, such as a status or a category.",
      "platforms": {
        "web": {
          "inherits": "span element attributes (title, aria-*, and the rest), forwarded to the root span"
        },
        "native": {}
      },
      "props": {
        "border": {
          "type": "enum",
          "values": [
            "none",
            "strong"
          ],
          "description": "Border weight. Leave it out to keep the border the variant draws. \"none\" removes the border; \"strong\" draws a full-contrast 1px border."
        },
        "dot": {
          "type": "boolean",
          "default": false,
          "description": "Show a leading status dot. The dot is decorative and hidden from assistive technology, so the label says the status in words. It takes its colour from tone, and follows the label colour without a tone."
        },
        "size": {
          "type": "enum",
          "values": [
            "default",
            "header",
            "inline",
            "sm"
          ],
          "default": "default",
          "description": "Chip size: \"header\" for page headers, \"sm\" for dense lists and tables, \"inline\" to sit in running text."
        },
        "tone": {
          "type": "enum",
          "values": [
            "neutral",
            "primary",
            "info",
            "success",
            "warning",
            "danger",
            "solid",
            "danger-tint",
            "danger-solid"
          ],
          "description": "Meaning of the chip. A status tone (neutral to danger) colours the dot and keeps the label and surface neutral; without a variant it uses the \"secondary\" surface. \"solid\", \"danger-tint\" and \"danger-solid\" set their own surface and replace the variant. Leave it out for the plain variant look."
        },
        "variant": {
          "type": "enum",
          "values": [
            "default",
            "destructive",
            "outline",
            "secondary",
            "soft"
          ],
          "description": "Surface of the chip. \"destructive\" still works, but new code uses tone \"danger-solid\", or tone \"danger\" with a dot for a calmer chip."
        }
      }
    },
    "button": {
      "name": "Button",
      "description": "Triggers an action when pressed. Use it for actions, not for navigation between pages (on web, render a link through asChild instead).",
      "platforms": {
        "web": {
          "inherits": "button element attributes, including `form`, `name`, `value`, event handlers and ARIA attributes, forwarded to the native button or the slotted element",
          "props": {
            "asChild": {
              "type": "boolean",
              "default": false,
              "description": "Use a single child element as the root. A button responds to the disabled attribute. A link keeps its link semantics and keyboard behavior and can still navigate when given the attribute."
            },
            "children": {
              "type": "node",
              "description": "Renderable content such as text, an icon, or both. With asChild, provide one element to become the root."
            },
            "disabled": {
              "type": "boolean",
              "default": false,
              "description": "Forwarded to the root element. Native buttons are removed from the tab order and cannot be activated while disabled."
            },
            "size": {
              "type": "enum",
              "values": [
                "default",
                "icon",
                "icon-lg",
                "lg",
                "sm"
              ],
              "default": "default",
              "description": "Height and padding. \"icon\" and \"icon-lg\" are square icon-only buttons; \"icon-lg\" is the 44 px touch target."
            },
            "type": {
              "type": "enum",
              "values": [
                "button",
                "submit",
                "reset"
              ],
              "description": "When omitted, React relies on the browser default, which submits an associated form. Explicit submit and reset use native form actions. The form attribute can target an external form, and the submitter's name and value are included with its form data."
            },
            "variant": {
              "type": "enum",
              "values": [
                "default",
                "destructive",
                "ghost",
                "link",
                "outline",
                "secondary",
                "unstyled"
              ],
              "default": "default",
              "description": "Visual emphasis. \"unstyled\" adds no classes: the button draws only its className, and size has no effect."
            }
          }
        },
        "native": {
          "inherits": "Pressable props except children (onPress, accessibilityLabel, style, and the rest)",
          "props": {
            "children": {
              "type": "text",
              "required": true,
              "description": "The label text, drawn in the variant's text style."
            },
            "textStyle": {
              "type": "style",
              "description": "Style for the label text, applied after the variant's text style."
            }
          }
        }
      },
      "props": {
        "disabled": {
          "type": "boolean",
          "default": false,
          "description": "Blocks presses and draws the disabled state."
        },
        "size": {
          "type": "enum",
          "values": [
            "default",
            "icon",
            "lg",
            "sm"
          ],
          "default": "default",
          "description": "Height and padding. \"icon\" is a square icon-only button."
        },
        "variant": {
          "type": "enum",
          "values": [
            "default",
            "destructive",
            "ghost",
            "link",
            "outline",
            "secondary"
          ],
          "default": "default",
          "description": "Visual emphasis. Use \"default\" for the main action, \"destructive\" only for irreversible actions, and \"link\" only inside text."
        }
      },
      "states": {
        "disabled": {
          "description": "Not pressable; drawn in the disabled style."
        },
        "focus": {
          "description": "Keyboard focus; draws the focus ring."
        },
        "hover": {
          "description": "Pointer over the button; the background or text shifts."
        },
        "pressed": {
          "description": "Being pressed. Native draws it; web keeps the hover style."
        }
      },
      "accessibility": {
        "role": "button",
        "labels": {
          "name": {
            "required": true,
            "description": "The accessible name. Visible label text provides it; an icon-only button needs aria-label on web or accessibilityLabel on native."
          }
        }
      }
    },
    "card": {
      "name": "Card",
      "description": "A surface that groups related content and actions.",
      "platforms": {
        "web": {},
        "native": {}
      },
      "props": {},
      "parts": {
        "Card": {
          "description": "The surface that holds the other parts."
        },
        "CardHeader": {
          "description": "The top area, holding the title and description."
        },
        "CardTitle": {
          "description": "The card's heading."
        },
        "CardDescription": {
          "description": "Supporting text under the title."
        },
        "CardContent": {
          "description": "The main body."
        },
        "CardFooter": {
          "description": "The bottom area, usually for actions."
        }
      }
    },
    "data-ring": {
      "name": "DataRing",
      "description": "Up to four related values as concentric rings, each a labelled meter with its value in text. Choose it to compare a few quotas or budgets at a glance; use a single ring for one value.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLDivElement` attributes",
          "props": {
            "size": {
              "type": "number",
              "default": 160,
              "description": "The outer ring's width and height in px. Each inner ring is one step smaller."
            },
            "stroke": {
              "type": "number",
              "default": 8,
              "description": "The ring thickness in px."
            }
          }
        },
        "native": {
          "inherits": "all `ViewProps`"
        }
      },
      "props": {
        "label": {
          "type": "string",
          "required": true,
          "description": "Names the whole chart for assistive technology."
        },
        "centerLabel": {
          "type": "node",
          "description": "Short text for the whole chart, such as a total. Web draws it at the centre of the rings; native shows it beside the chart name."
        },
        "legend": {
          "type": "enum",
          "values": [
            "hidden",
            "visible"
          ],
          "default": "visible",
          "description": "Whether the label and value of each series show as text. Hidden still reads to a screen reader."
        }
      },
      "states": {
        "no-data": {
          "description": "A series without a value draws no arc, keeps its place and reads \"no data yet\"."
        }
      },
      "accessibility": {
        "role": "group",
        "labels": {
          "label": {
            "required": true,
            "description": "The chart's name, such as \"Plan usage\"."
          },
          "series": {
            "required": true,
            "description": "Each series label names its meter (web) or progress bar (native), such as \"Credits\"."
          }
        }
      },
      "parts": {
        "DataRing": {
          "description": "The chart. It reads at most four DataRingSeries children, the first as the outermost ring (web) or the first row (native)."
        },
        "DataRingSeries": {
          "description": "One series: label, value, max, unit, tone and valueText on both platforms, plus threshold on web. It renders nothing itself."
        }
      }
    },
    "glass-card": {
      "name": "GlassCard",
      "description": "A frosted-glass surface that groups related content, for a card that sits over imagery or a gradient. Choose Card on a plain background, where blur adds nothing.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLDivElement` attributes"
        }
      },
      "props": {
        "material": {
          "type": "enum",
          "values": [
            "glass",
            "solid"
          ],
          "default": "glass",
          "description": "The surface material. \"glass\" is translucent with a backdrop blur, a hairline border and a top highlight. \"solid\" is opaque, with no blur, and makes everything inside it solid. A glass surface also turns solid when the user asks for reduced transparency or more contrast, when glass is switched off for the page, and where the platform cannot blur."
        }
      }
    },
    "glass-panel": {
      "name": "GlassPanel",
      "description": "A frosted-glass surface for floating chrome such as a toolbar, a dock or a sheet over page content. Choose GlassCard to group content inside the page.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLDivElement` attributes"
        }
      },
      "props": {
        "material": {
          "type": "enum",
          "values": [
            "glass",
            "solid"
          ],
          "default": "glass",
          "description": "The surface material. \"glass\" is translucent with a backdrop blur, a hairline border and a top highlight. \"solid\" is opaque, with no blur, and makes everything inside it solid. A glass surface also turns solid when the user asks for reduced transparency or more contrast, when glass is switched off for the page, and where the platform cannot blur."
        }
      }
    },
    "heading": {
      "name": "Heading",
      "description": "A section title, ranked h1 to h6, with theme-overridable typography.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLHeadingElement` attributes",
          "props": {
            "size": {
              "type": "enum",
              "values": [
                1,
                2,
                3,
                4,
                5,
                6
              ],
              "description": "The visual scale step. Defaults to level."
            }
          }
        },
        "native": {}
      },
      "props": {
        "level": {
          "type": "enum",
          "values": [
            1,
            2,
            3,
            4,
            5,
            6
          ],
          "default": 2,
          "description": "The heading rank, 1 (page title) to 6."
        }
      },
      "accessibility": {
        "role": "heading"
      }
    },
    "holo-panel": {
      "name": "HoloPanel",
      "description": "A titled panel for streamed or agent-made content. It can lift by a depth role, say its loading, streaming or error phase in words, and stay readable when glass is off. Glass panels nested more than three deep draw solid.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLElement` attributes of a section, except `aria-label`, `aria-labelledby` and `title`"
        },
        "native": {
          "inherits": "all `ViewProps`"
        }
      },
      "props": {
        "title": {
          "type": "node",
          "required": true,
          "description": "The visible heading. It also names the panel for every user, so there is no separate label."
        },
        "phase": {
          "type": "enum",
          "values": [
            "error",
            "loading",
            "ready",
            "streaming"
          ],
          "description": "What the content is doing. A status region says the phase in words and the streamed text is not announced. \"error\" needs an error."
        },
        "depth": {
          "type": "enum",
          "values": [
            "z-0",
            "z-1",
            "z-2",
            "z-3",
            "z-4"
          ],
          "description": "Lifts the panel by the offset of that depth role. Leave it out for a flat panel."
        },
        "headingLevel": {
          "type": "enum",
          "values": [
            2,
            3,
            4,
            5,
            6
          ],
          "default": 2,
          "description": "The rank of the title heading."
        },
        "material": {
          "type": "enum",
          "values": [
            "glass",
            "solid"
          ],
          "default": "glass",
          "description": "Glass inside a glass scope, solid elsewhere. \"solid\" opts out and makes every panel inside it solid too."
        }
      },
      "states": {
        "streaming": {
          "description": "The panel is busy, so a screen reader holds back. The status region says Streaming and the streamed body is not announced."
        },
        "error": {
          "description": "An error with an optional code and a message replaces the status. The message shows in an alert region, and the colour sits on the border, not on the words."
        },
        "capped": {
          "description": "A panel more than three glass layers deep draws solid and warns in development."
        }
      },
      "accessibility": {
        "role": "region",
        "labels": {
          "title": {
            "required": true,
            "description": "The heading names the region through aria-labelledby, so the visible and the spoken name match."
          }
        }
      }
    },
    "orbital-menu": {
      "name": "OrbitalMenu",
      "description": "A toolbar that stays on screen. Its toggle buttons orbit a hub, eight to a ring, with a new ring outside the last for each eight more. A pointer, a key, a voice command, a gesture or an agent can each reach every item. Use a radial menu for a few actions that close once one runs.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLDivElement` attributes, forwarded to the toolbar element"
        },
        "native": {
          "inherits": "all `ViewProps`"
        }
      },
      "props": {
        "label": {
          "type": "string",
          "required": true,
          "description": "Names the toolbar for assistive technology, such as \"Canvas tools\"."
        },
        "hubLabel": {
          "type": "string",
          "description": "Visible text on the hub, at the centre of the rings. Leave it out for an empty hub."
        },
        "startAngle": {
          "type": "number",
          "default": 0,
          "description": "Where the first item of each ring sits, in degrees clockwise from the top."
        }
      },
      "states": {
        "danger-pending": {
          "description": "An item with tone \"danger\" that a voice, gesture or agent activate intent reached once. It takes focus and the toolbar says so. A second activate within 5 seconds runs it. A key press or a tap runs it at once."
        },
        "pressed": {
          "description": "An item whose pressed prop is true. The toolbar does not keep this state: the app sets pressed from what onSelect reports."
        }
      },
      "accessibility": {
        "role": "toolbar",
        "labels": {
          "label": {
            "required": true,
            "description": "The toolbar's name, such as \"Canvas tools\"."
          },
          "item": {
            "required": true,
            "description": "An item's visible label is its accessible name, so a spoken label and a screen reader name match."
          }
        }
      },
      "intents": [
        "activate",
        "dismiss",
        "next",
        "previous"
      ],
      "parts": {
        "OrbitalMenu": {
          "description": "The toolbar and its hub. It reads OrbitalMenuItem children, eight to a ring, and calls onDismiss() when Escape or a dismiss intent reaches it. It never hides itself."
        },
        "OrbitalMenuItem": {
          "description": "One toggle button: value, label, icon, tone, disabled, pressed and onSelect(value). It renders nothing itself; OrbitalMenu draws it."
        }
      }
    },
    "radial-menu": {
      "name": "RadialMenu",
      "description": "A menu whose items sit on a ring around a point, for up to eight quick actions that a pointer, a key, a voice command, a gesture or an agent can each reach. Use a dropdown menu for a longer list.",
      "platforms": {
        "web": {
          "inherits": "all native `HTMLDivElement` attributes, forwarded to the menu element",
          "props": {
            "anchorX": {
              "type": "number",
              "description": "Distance from the left of the viewport in px where the ring is centred. Set it with anchorY. Without both, the ring is centred in its positioned parent."
            },
            "anchorY": {
              "type": "number",
              "description": "Distance from the top of the viewport in px where the ring is centred. Set it with anchorX."
            }
          }
        },
        "native": {
          "inherits": "all `ViewProps`",
          "props": {
            "anchorX": {
              "type": "number",
              "description": "Distance from the left of the parent in points where the ring is centred. Set it with anchorY. Without both, the ring is centred in its parent."
            },
            "anchorY": {
              "type": "number",
              "description": "Distance from the top of the parent in points where the ring is centred. Set it with anchorX."
            }
          }
        }
      },
      "props": {
        "label": {
          "type": "string",
          "required": true,
          "description": "Names the menu for assistive technology, such as \"Quick actions\"."
        },
        "open": {
          "type": "boolean",
          "description": "Whether the menu shows. Set it to control the menu; leave it out and use defaultOpen to let the menu keep its own state. The menu asks to close through onOpenChange."
        },
        "defaultOpen": {
          "type": "boolean",
          "default": false,
          "description": "Whether the menu starts open, when open is not set."
        },
        "startAngle": {
          "type": "number",
          "default": 0,
          "description": "Where the first item sits, in degrees clockwise from the top."
        },
        "sweep": {
          "type": "number",
          "default": 360,
          "description": "Degrees the items share, from 90 to 360. Less than 360 packs the items into an arc."
        }
      },
      "states": {
        "danger-pending": {
          "description": "An item with tone \"danger\" that a voice, gesture or agent activate intent reached once. It takes focus and the menu says so. A second activate within 5 seconds runs it. A key press or a tap runs it at once."
        }
      },
      "accessibility": {
        "role": "menu",
        "labels": {
          "label": {
            "required": true,
            "description": "The menu's name, such as \"Quick actions\"."
          },
          "item": {
            "required": true,
            "description": "An item's visible label is its accessible name, so a spoken label and a screen reader name match."
          }
        }
      },
      "intents": [
        "activate",
        "dismiss",
        "next",
        "previous"
      ],
      "parts": {
        "RadialMenu": {
          "description": "The menu. It reads at most eight RadialMenuItem children, placed clockwise from startAngle. onOpenChange(open) reports every request to open or close."
        },
        "RadialMenuItem": {
          "description": "One action: value, label, icon, tone, disabled and onSelect(value). It renders nothing itself; RadialMenu draws it."
        }
      }
    },
    "text": {
      "name": "Text",
      "description": "Body text whose scale, tone and weight come from the theme tokens.",
      "platforms": {
        "web": {},
        "native": {}
      },
      "props": {
        "size": {
          "type": "enum",
          "values": [
            "base",
            "caption",
            "lead",
            "small"
          ],
          "description": "The type scale step."
        },
        "tone": {
          "type": "enum",
          "values": [
            "default",
            "muted"
          ],
          "description": "The text color role. \"muted\" is for secondary text."
        },
        "weight": {
          "type": "enum",
          "values": [
            "medium",
            "normal",
            "semibold"
          ],
          "description": "The font weight."
        }
      }
    }
  }
} as const satisfies ComponentContracts;

export const nativeDepthTokens = {
  "dark": {
    "z-0": {
      "border": "#262626",
      "offset": 0,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#000000",
      "tint": 0.82
    },
    "z-1": {
      "border": "#262626",
      "offset": 2,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#000000",
      "tint": 0.82
    },
    "z-2": {
      "border": "#262626",
      "offset": 8,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#000000",
      "tint": 0.82
    },
    "z-3": {
      "border": "#3a3a3a",
      "offset": 16,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#000000",
      "tint": 0.9
    },
    "z-4": {
      "border": "#3a3a3a",
      "offset": 32,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#000000",
      "tint": 0.9
    }
  },
  "light": {
    "z-0": {
      "border": "#e5e5e5",
      "offset": 0,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#ffffff",
      "tint": 0.82
    },
    "z-1": {
      "border": "#e5e5e5",
      "offset": 2,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#ffffff",
      "tint": 0.82
    },
    "z-2": {
      "border": "#e5e5e5",
      "offset": 8,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#ffffff",
      "tint": 0.82
    },
    "z-3": {
      "border": "#e5e5e5",
      "offset": 16,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#ffffff",
      "tint": 0.9
    },
    "z-4": {
      "border": "#e5e5e5",
      "offset": 32,
      "shadow": {
        "elevation": 0,
        "shadowColor": "#000000",
        "shadowOffset": {
          "height": 0,
          "width": 0
        },
        "shadowOpacity": 0,
        "shadowRadius": 0
      },
      "surface": "#ffffff",
      "tint": 0.9
    }
  }
} as const;

export const nativeTargetTokens = {
  "min": 44,
  "pointer": 24,
  "touch": 44,
  "spatial": 60
} as const;

export type { SemanticColorName };

/** Tokens resolved to React Native units: sRGB colors, points, native shadows. */
export const nativeTokens = {
  color: nativeColorTokens,
  depth: nativeDepthTokens,
  glass: nativeGlassTokens,
  motion: nativeMotionTokens,
  radius: nativeRadiusTokens,
  spacing: nativeSpacingTokens,
  target: nativeTargetTokens,
  typography: nativeTypographyTokens,
} as const;

/** Product themes resolved to native units: sRGB hex, points, primary font faces. */
export const productThemes = {
  "maia": {
    "colors": {
      "dark": {
        "background": "#000000",
        "foreground": "#ffffff",
        "card": "#000000",
        "cardForeground": "#ffffff",
        "popover": "#000000",
        "popoverForeground": "#ededed",
        "primary": "#ffffff",
        "primaryForeground": "#000000",
        "secondary": "#262626",
        "secondaryForeground": "#ededed",
        "muted": "#000000",
        "mutedForeground": "#a3a3a3",
        "accent": "#262626",
        "accentForeground": "#ededed",
        "destructive": "#fa6961",
        "destructiveForeground": "#171717",
        "success": "#4ed589",
        "successForeground": "#171717",
        "warning": "#f0bb3b",
        "warningForeground": "#171717",
        "info": "#65b2f1",
        "infoForeground": "#171717",
        "diffAdded": "#102b17",
        "diffRemoved": "#3b1816",
        "border": "#262626",
        "input": "#696969",
        "ring": "#d4d4d4",
        "sidebar": "#000000",
        "pill": "#000000",
        "pillBorder": "#262626",
        "composerBorder": "#2a2a2a",
        "statusNeedsYou": "#eab305",
        "statusUnread": "#3b82f6",
        "statusFailed": "#ef4444",
        "statusDone": "#00c950",
        "statusRing": "#a3a3a3"
      },
      "light": {
        "background": "#ffffff",
        "foreground": "#000000",
        "card": "#ffffff",
        "cardForeground": "#000000",
        "popover": "#ffffff",
        "popoverForeground": "#000000",
        "primary": "#000000",
        "primaryForeground": "#ffffff",
        "secondary": "#f5f5f5",
        "secondaryForeground": "#171717",
        "muted": "#f5f5f5",
        "mutedForeground": "#6a6a6a",
        "accent": "#f5f5f5",
        "accentForeground": "#171717",
        "destructive": "#cf1f29",
        "destructiveForeground": "#fafafa",
        "success": "#1e7546",
        "successForeground": "#fafafa",
        "warning": "#825a27",
        "warningForeground": "#fafafa",
        "info": "#1762b6",
        "infoForeground": "#fafafa",
        "diffAdded": "#d9f3dd",
        "diffRemoved": "#ffe4e1",
        "border": "#e5e5e5",
        "input": "#858585",
        "ring": "#0a0a0a",
        "sidebar": "#fafafa",
        "pill": "#f5f5f5",
        "pillBorder": "#e5e5e5",
        "composerBorder": "#d4d4d4",
        "statusNeedsYou": "#a65f00",
        "statusUnread": "#2563eb",
        "statusFailed": "#dc2626",
        "statusDone": "#15803d",
        "statusRing": "#737373"
      }
    },
    "defaultMode": null,
    "label": "Maia",
    "radius": {
      "none": 0,
      "sm": 4,
      "md": 8,
      "lg": 12,
      "xl": 16,
      "full": 9999,
      "control": 4,
      "surface": 6
    },
    "typography": {
      "fontFamily": {
        "sans": "JetBrains Mono",
        "display": "JetBrains Mono",
        "mono": "JetBrains Mono"
      },
      "fontWeight": {
        "heading": 500,
        "display": 600,
        "body": 400,
        "caption": 400,
        "label": 500
      },
      "scale": {
        "display": {
          "fontSize": 28,
          "lineHeight": 30.8
        },
        "h1": {
          "fontSize": 20,
          "lineHeight": 26
        },
        "h2": {
          "fontSize": 14,
          "lineHeight": 19.6
        },
        "h3": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "h4": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "h5": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "h6": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "bodyLarge": {
          "fontSize": 15,
          "lineHeight": 24
        },
        "body": {
          "fontSize": 14,
          "lineHeight": 21
        },
        "bodySmall": {
          "fontSize": 13,
          "lineHeight": 18.85
        },
        "caption": {
          "fontSize": 12,
          "lineHeight": 16.8
        },
        "label": {
          "fontSize": 11,
          "lineHeight": 15.4
        }
      }
    }
  },
  "paas": {
    "colors": {
      "dark": {
        "background": "#000000",
        "foreground": "#ffffff",
        "card": "#000000",
        "cardForeground": "#ffffff",
        "popover": "#000000",
        "popoverForeground": "#ededed",
        "primary": "#ffffff",
        "primaryForeground": "#000000",
        "secondary": "#262626",
        "secondaryForeground": "#ededed",
        "muted": "#000000",
        "mutedForeground": "#a3a3a3",
        "accent": "#262626",
        "accentForeground": "#ededed",
        "destructive": "#fa6961",
        "destructiveForeground": "#171717",
        "success": "#4ed589",
        "successForeground": "#171717",
        "warning": "#f0bb3b",
        "warningForeground": "#171717",
        "info": "#65b2f1",
        "infoForeground": "#171717",
        "diffAdded": "#102b17",
        "diffRemoved": "#3b1816",
        "border": "#262626",
        "input": "#696969",
        "ring": "#d4d4d4",
        "sidebar": "#000000",
        "pill": "#000000",
        "pillBorder": "#262626",
        "composerBorder": "#2a2a2a",
        "statusNeedsYou": "#eab305",
        "statusUnread": "#3b82f6",
        "statusFailed": "#ef4444",
        "statusDone": "#00c950",
        "statusRing": "#a3a3a3"
      },
      "light": {
        "background": "#ffffff",
        "foreground": "#000000",
        "card": "#ffffff",
        "cardForeground": "#000000",
        "popover": "#ffffff",
        "popoverForeground": "#000000",
        "primary": "#000000",
        "primaryForeground": "#ffffff",
        "secondary": "#f5f5f5",
        "secondaryForeground": "#171717",
        "muted": "#f5f5f5",
        "mutedForeground": "#6a6a6a",
        "accent": "#f5f5f5",
        "accentForeground": "#171717",
        "destructive": "#cf1f29",
        "destructiveForeground": "#fafafa",
        "success": "#1e7546",
        "successForeground": "#fafafa",
        "warning": "#825a27",
        "warningForeground": "#fafafa",
        "info": "#1762b6",
        "infoForeground": "#fafafa",
        "diffAdded": "#d9f3dd",
        "diffRemoved": "#ffe4e1",
        "border": "#e5e5e5",
        "input": "#858585",
        "ring": "#0a0a0a",
        "sidebar": "#fafafa",
        "pill": "#f5f5f5",
        "pillBorder": "#e5e5e5",
        "composerBorder": "#d4d4d4",
        "statusNeedsYou": "#a65f00",
        "statusUnread": "#2563eb",
        "statusFailed": "#dc2626",
        "statusDone": "#15803d",
        "statusRing": "#737373"
      }
    },
    "defaultMode": "dark",
    "label": "PaaS",
    "radius": {
      "none": 0,
      "sm": 4,
      "md": 8,
      "lg": 12,
      "xl": 16,
      "full": 9999,
      "control": 4,
      "surface": 6
    },
    "typography": {
      "fontFamily": {
        "sans": "JetBrains Mono",
        "display": "JetBrains Mono",
        "mono": "JetBrains Mono"
      },
      "fontWeight": {
        "heading": 500,
        "display": 600,
        "body": 400,
        "caption": 400,
        "label": 500
      },
      "scale": {
        "display": {
          "fontSize": 28,
          "lineHeight": 30.8
        },
        "h1": {
          "fontSize": 20,
          "lineHeight": 26
        },
        "h2": {
          "fontSize": 14,
          "lineHeight": 19.6
        },
        "h3": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "h4": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "h5": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "h6": {
          "fontSize": 13,
          "lineHeight": 18.2
        },
        "bodyLarge": {
          "fontSize": 15,
          "lineHeight": 24
        },
        "body": {
          "fontSize": 14,
          "lineHeight": 21
        },
        "bodySmall": {
          "fontSize": 13,
          "lineHeight": 18.85
        },
        "caption": {
          "fontSize": 12,
          "lineHeight": 16.8
        },
        "label": {
          "fontSize": 11,
          "lineHeight": 15.4
        }
      }
    }
  }
} as const;

/** Plain object for Tamagui's `createTokens`; this package does not depend on Tamagui. */
export const tamaguiTokens = {
  "color": {
    "backgroundDark": "#000000",
    "foregroundDark": "#ffffff",
    "cardDark": "#000000",
    "cardForegroundDark": "#ffffff",
    "popoverDark": "#000000",
    "popoverForegroundDark": "#ededed",
    "primaryDark": "#ffffff",
    "primaryForegroundDark": "#000000",
    "secondaryDark": "#262626",
    "secondaryForegroundDark": "#ededed",
    "mutedDark": "#262626",
    "mutedForegroundDark": "#a3a3a3",
    "accentDark": "#262626",
    "accentForegroundDark": "#ededed",
    "destructiveDark": "#fa6961",
    "destructiveForegroundDark": "#171717",
    "successDark": "#4ed589",
    "successForegroundDark": "#171717",
    "warningDark": "#f0bb3b",
    "warningForegroundDark": "#171717",
    "infoDark": "#65b2f1",
    "infoForegroundDark": "#171717",
    "diffAddedDark": "#102b17",
    "diffRemovedDark": "#3b1816",
    "borderDark": "#262626",
    "inputDark": "#696969",
    "ringDark": "#d4d4d4",
    "sidebarDark": "#000000",
    "pillDark": "#000000",
    "pillBorderDark": "#262626",
    "composerBorderDark": "#2a2a2a",
    "statusNeedsYouDark": "#eab305",
    "statusUnreadDark": "#3b82f6",
    "statusFailedDark": "#ef4444",
    "statusDoneDark": "#00c950",
    "statusRingDark": "#a3a3a3",
    "backgroundLight": "#ffffff",
    "foregroundLight": "#000000",
    "cardLight": "#ffffff",
    "cardForegroundLight": "#000000",
    "popoverLight": "#ffffff",
    "popoverForegroundLight": "#000000",
    "primaryLight": "#000000",
    "primaryForegroundLight": "#ffffff",
    "secondaryLight": "#f5f5f5",
    "secondaryForegroundLight": "#171717",
    "mutedLight": "#f5f5f5",
    "mutedForegroundLight": "#6a6a6a",
    "accentLight": "#f5f5f5",
    "accentForegroundLight": "#171717",
    "destructiveLight": "#cf1f29",
    "destructiveForegroundLight": "#fafafa",
    "successLight": "#1e7546",
    "successForegroundLight": "#fafafa",
    "warningLight": "#825a27",
    "warningForegroundLight": "#fafafa",
    "infoLight": "#1762b6",
    "infoForegroundLight": "#fafafa",
    "diffAddedLight": "#d9f3dd",
    "diffRemovedLight": "#ffe4e1",
    "borderLight": "#e5e5e5",
    "inputLight": "#858585",
    "ringLight": "#0a0a0a",
    "sidebarLight": "#fafafa",
    "pillLight": "#f5f5f5",
    "pillBorderLight": "#e5e5e5",
    "composerBorderLight": "#d4d4d4",
    "statusNeedsYouLight": "#a65f00",
    "statusUnreadLight": "#2563eb",
    "statusFailedLight": "#dc2626",
    "statusDoneLight": "#15803d",
    "statusRingLight": "#737373"
  },
  "radius": {
    "none": 0,
    "sm": 4,
    "md": 8,
    "lg": 12,
    "xl": 16,
    "full": 9999,
    "control": 4,
    "surface": 6
  },
  "size": {
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 20,
    "6": 24,
    "8": 32,
    "10": 40,
    "12": 48,
    "16": 64,
    "24": 96
  },
  "space": {
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 20,
    "6": 24,
    "8": 32,
    "10": 40,
    "12": 48,
    "16": 64,
    "24": 96
  },
  "zIndex": {
    "0": 0,
    "1": 100,
    "2": 200,
    "3": 300,
    "4": 400,
    "5": 500
  }
} as const;

/** Plain object for Tamagui's `createTamagui({ themes })`, keyed `<theme>_<mode>`. */
export const tamaguiThemes = {
  "maia_dark": {
    "background": "#000000",
    "color": "#ffffff",
    "card": "#000000",
    "cardForeground": "#ffffff",
    "popover": "#000000",
    "popoverForeground": "#ededed",
    "primary": "#ffffff",
    "primaryForeground": "#000000",
    "secondary": "#262626",
    "secondaryForeground": "#ededed",
    "muted": "#000000",
    "mutedForeground": "#a3a3a3",
    "accent": "#262626",
    "accentForeground": "#ededed",
    "destructive": "#fa6961",
    "destructiveForeground": "#171717",
    "success": "#4ed589",
    "successForeground": "#171717",
    "warning": "#f0bb3b",
    "warningForeground": "#171717",
    "info": "#65b2f1",
    "infoForeground": "#171717",
    "diffAdded": "#102b17",
    "diffRemoved": "#3b1816",
    "borderColor": "#262626",
    "input": "#696969",
    "ring": "#d4d4d4",
    "sidebar": "#000000",
    "pill": "#000000",
    "pillBorder": "#262626",
    "composerBorder": "#2a2a2a",
    "statusNeedsYou": "#eab305",
    "statusUnread": "#3b82f6",
    "statusFailed": "#ef4444",
    "statusDone": "#00c950",
    "statusRing": "#a3a3a3",
    "placeholderColor": "#a3a3a3"
  },
  "maia_light": {
    "background": "#ffffff",
    "color": "#000000",
    "card": "#ffffff",
    "cardForeground": "#000000",
    "popover": "#ffffff",
    "popoverForeground": "#000000",
    "primary": "#000000",
    "primaryForeground": "#ffffff",
    "secondary": "#f5f5f5",
    "secondaryForeground": "#171717",
    "muted": "#f5f5f5",
    "mutedForeground": "#6a6a6a",
    "accent": "#f5f5f5",
    "accentForeground": "#171717",
    "destructive": "#cf1f29",
    "destructiveForeground": "#fafafa",
    "success": "#1e7546",
    "successForeground": "#fafafa",
    "warning": "#825a27",
    "warningForeground": "#fafafa",
    "info": "#1762b6",
    "infoForeground": "#fafafa",
    "diffAdded": "#d9f3dd",
    "diffRemoved": "#ffe4e1",
    "borderColor": "#e5e5e5",
    "input": "#858585",
    "ring": "#0a0a0a",
    "sidebar": "#fafafa",
    "pill": "#f5f5f5",
    "pillBorder": "#e5e5e5",
    "composerBorder": "#d4d4d4",
    "statusNeedsYou": "#a65f00",
    "statusUnread": "#2563eb",
    "statusFailed": "#dc2626",
    "statusDone": "#15803d",
    "statusRing": "#737373",
    "placeholderColor": "#6a6a6a"
  },
  "paas_dark": {
    "background": "#000000",
    "color": "#ffffff",
    "card": "#000000",
    "cardForeground": "#ffffff",
    "popover": "#000000",
    "popoverForeground": "#ededed",
    "primary": "#ffffff",
    "primaryForeground": "#000000",
    "secondary": "#262626",
    "secondaryForeground": "#ededed",
    "muted": "#000000",
    "mutedForeground": "#a3a3a3",
    "accent": "#262626",
    "accentForeground": "#ededed",
    "destructive": "#fa6961",
    "destructiveForeground": "#171717",
    "success": "#4ed589",
    "successForeground": "#171717",
    "warning": "#f0bb3b",
    "warningForeground": "#171717",
    "info": "#65b2f1",
    "infoForeground": "#171717",
    "diffAdded": "#102b17",
    "diffRemoved": "#3b1816",
    "borderColor": "#262626",
    "input": "#696969",
    "ring": "#d4d4d4",
    "sidebar": "#000000",
    "pill": "#000000",
    "pillBorder": "#262626",
    "composerBorder": "#2a2a2a",
    "statusNeedsYou": "#eab305",
    "statusUnread": "#3b82f6",
    "statusFailed": "#ef4444",
    "statusDone": "#00c950",
    "statusRing": "#a3a3a3",
    "placeholderColor": "#a3a3a3"
  },
  "paas_light": {
    "background": "#ffffff",
    "color": "#000000",
    "card": "#ffffff",
    "cardForeground": "#000000",
    "popover": "#ffffff",
    "popoverForeground": "#000000",
    "primary": "#000000",
    "primaryForeground": "#ffffff",
    "secondary": "#f5f5f5",
    "secondaryForeground": "#171717",
    "muted": "#f5f5f5",
    "mutedForeground": "#6a6a6a",
    "accent": "#f5f5f5",
    "accentForeground": "#171717",
    "destructive": "#cf1f29",
    "destructiveForeground": "#fafafa",
    "success": "#1e7546",
    "successForeground": "#fafafa",
    "warning": "#825a27",
    "warningForeground": "#fafafa",
    "info": "#1762b6",
    "infoForeground": "#fafafa",
    "diffAdded": "#d9f3dd",
    "diffRemoved": "#ffe4e1",
    "borderColor": "#e5e5e5",
    "input": "#858585",
    "ring": "#0a0a0a",
    "sidebar": "#fafafa",
    "pill": "#f5f5f5",
    "pillBorder": "#e5e5e5",
    "composerBorder": "#d4d4d4",
    "statusNeedsYou": "#a65f00",
    "statusUnread": "#2563eb",
    "statusFailed": "#dc2626",
    "statusDone": "#15803d",
    "statusRing": "#737373",
    "placeholderColor": "#6a6a6a"
  }
} as const;

export type BadgeVariant =
  (typeof componentContracts.components.badge.props.variant.values)[number];
export type ButtonSize =
  (typeof componentContracts.components.button.props.size.values)[number];
export type ButtonVariant =
  (typeof componentContracts.components.button.props.variant.values)[number];
export type CardPart = keyof typeof componentContracts.components.card.parts;
export type HeadingLevel =
  (typeof componentContracts.components.heading.props.level.values)[number];
export type TextSize =
  (typeof componentContracts.components.text.props.size.values)[number];
export type TextTone =
  (typeof componentContracts.components.text.props.tone.values)[number];
export type TextWeight =
  (typeof componentContracts.components.text.props.weight.values)[number];
export type ProductThemeName = keyof typeof productThemes;
export type TamaguiThemeName = keyof typeof tamaguiThemes;
