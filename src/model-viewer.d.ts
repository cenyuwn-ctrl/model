import type React from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          poster?: string;
          alt?: string;
          "camera-controls"?: boolean;
          "auto-rotate"?: boolean;
          "disable-zoom"?: boolean;
          ar?: boolean;
          "shadow-intensity"?: string;
          exposure?: string;
          "environment-image"?: string;
          "camera-orbit"?: string;
          "field-of-view"?: string;
        },
        HTMLElement
      >;
    }
  }
}

export {};