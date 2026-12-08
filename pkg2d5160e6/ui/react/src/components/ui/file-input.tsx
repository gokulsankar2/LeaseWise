import * as React from "react"
import { Upload } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Button } from "./button"

/**
 * c3 FileInput — a transparent (ghost) Button (left) with a right-edge divider +
 * filename area (right) inside a 1px border frame. Clicking either side opens the
 * native file picker.
 *
 * Filename area shows:
 *   0 files → placeholderText (default "Upload File")
 *   1 file  → the file's name
 *   2+      → "N files"
 *
 * Theming lives in file-input.scss; Button styling is delegated to Button.
 */

const filenameLayout = cva(
  [
    "flex min-w-0 flex-1 items-center",
    "font-sans text-c3-regular-body-p2 truncate text-left",
  ].join(" "),
  {
    variants: {
      size: { sm: "h-7 px-[var(--c3-style-spacing-8)]", md: "h-8 px-[var(--c3-style-spacing-12)]", lg: "h-9 px-[var(--c3-style-spacing-12)]" },
    },
    defaultVariants: { size: "md" },
  }
)

type FileInputProps = Omit<React.ComponentProps<"input">, "size" | "type" | "defaultValue"> &
  VariantProps<typeof filenameLayout> & {
    buttonLabel?: string
    placeholderText?: string
    /**
     * Display-only seed for the filename area (e.g. when restoring a previously
     * uploaded list, or for visual stories). The browser does not allow us to
     * pre-fill <input type="file">, so this only drives the rendered label.
     */
    defaultFileNames?: string[]
  }

function FileInput({
  className,
  size = "md",
  buttonLabel = "Upload",
  placeholderText = "Upload file",
  disabled,
  onChange,
  multiple,
  defaultFileNames,
  ...props
}: FileInputProps) {
  const [fileNames, setFileNames] = React.useState<string[]>(
    defaultFileNames ?? [],
  )
  const inputRef = React.useRef<HTMLInputElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileNames(
      e.target.files ? Array.from(e.target.files).map((f) => f.name) : [],
    )
    onChange?.(e)
  }

  const openPicker = () => {
    if (!disabled) inputRef.current?.click()
  }

  const label =
    fileNames.length === 0
      ? placeholderText
      : fileNames.length === 1
        ? fileNames[0]
        : `${fileNames.length} files uploaded`
  const hasFile = fileNames.length > 0

  return (
    <div
      data-slot="file-input"
      className={cn(
        "flex w-full items-stretch overflow-hidden rounded-[var(--c3-style-border-radius-4)] border border-[var(--c3-style-basic-border-border)]",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        disabled={disabled}
        multiple={multiple}
        onChange={handleChange}
        {...props}
      />
      <Button
        type="button"
        variant="ghost"
        appearance="neutral"
        size={size ?? "md"}
        disabled={disabled}
        leadingIcon={<Upload />}
        onClick={openPicker}
        // Divider = this Button's right border. The base Button has a 1px transparent
        // border on all four sides, so its right border is inset 1px at the top and
        // bottom (drawn only along the padding edge) — leaving a small notch at each
        // end of the divider where the filename area's fill shows through. Zero the
        // top/bottom borders here so the right-border divider spans the full inner
        // height. The button's height is fixed (h-28/32/36), so this doesn't resize it.
        className="shrink-0 rounded-l-[var(--c3-style-border-radius-4)] rounded-r-none border-y-0 border-r border-r-[var(--c3-style-basic-border-action)]"
      >
        {buttonLabel}
      </Button>
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        className={cn(
          // px per size lives in filenameLayout (Figma 51474-9686: sm 8, md/lg 12).
          "cursor-pointer bg-[var(--c3-style-basic-bg-input)] text-[var(--c3-style-basic-fg-secondary)] disabled:cursor-not-allowed disabled:opacity-50",
          // Round the right corners to match the outer frame's 4px radius. The frame is
          // overflow-hidden with rounded corners, but this filled area is a square — so at
          // the frame's top-right/bottom-right the fill is clipped by the corner curve,
          // exposing the page behind as a small angular notch. Giving the fill a concentric
          // right radius makes it follow the frame corner, removing the gap.
          "rounded-r-[var(--c3-style-border-radius-4)]",
          hasFile && "text-[var(--c3-style-basic-fg-primary)]",
          filenameLayout({ size }),
        )}
      >
        {label}
      </button>
    </div>
  )
}

export { FileInput }
