import { cva } from "class-variance-authority"

/**
 * Input wrapper cva — layout/size only (theming lives in input.scss). Kept in a
 * sibling module so input.tsx exports only components (React Fast Refresh:
 * react-refresh/only-export-components). Consumers (e.g. date-picker) import
 * `inputWrapperVariants` from here.
 */
export const inputWrapperVariants = cva(
  [
    "flex w-full items-center",
    "font-sans text-c3-regular-body-p2",
    "[&_svg]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      size: {
        sm: "input--size-sm",
        md: "input--size-md",
        lg: "input--size-lg",
      },
    },
    defaultVariants: { size: "md" },
  }
)
