import { useEffect, useRef, type ReactNode } from 'react'

/** Modal on a native <dialog>: bottom sheet on phones, centered card on desktop. Esc and backdrop close it. */
export function Sheet(props: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (props.open && !dialog.open) dialog.showModal()
    if (!props.open && dialog.open) dialog.close()
  }, [props.open])

  return (
    <dialog
      ref={ref}
      onClose={props.onClose}
      onClick={(event) => event.target === ref.current && props.onClose()}
      className="bg-surface text-fg border-line pb-safe mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-full overflow-y-auto rounded-t-2xl border p-0 md:my-auto md:max-w-lg md:rounded-xl"
    >
      {props.open && <div className="p-4">{props.children}</div>}
    </dialog>
  )
}
