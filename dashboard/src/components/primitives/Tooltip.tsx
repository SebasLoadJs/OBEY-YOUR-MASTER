import {
	autoUpdate,
	flip,
	FloatingPortal,
	offset,
	type Placement,
	safePolygon,
	shift,
	useDismiss,
	useFloating,
	useFocus,
	useHover,
	useInteractions,
	useMergeRefs,
	useRole,
} from "@floating-ui/react";
import { cloneElement, type ReactElement, type Ref, useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

let usingTouch = false;
let touchListenersBound = false;

function bindTouchTracking(): void {
	if (touchListenersBound || typeof document === "undefined") return;
	touchListenersBound = true;
	document.addEventListener(
		"touchstart",
		() => {
			usingTouch = true;
		},
		{ passive: true },
	);
	let lastMouse = 0;
	document.addEventListener(
		"mousemove",
		() => {
			const now = Date.now();
			if (now - lastMouse < 200) usingTouch = false;
			lastMouse = now;
		},
		{ passive: true },
	);
}

/** Accessible, collision-aware tooltip powered by Floating UI. */
export function Tooltip({
	label,
	placement = "top",
	children,
}: {
	label: string;
	placement?: Placement;
	children: ReactElement<{ ref?: Ref<HTMLElement> }>;
}): React.JSX.Element {
	const [open, setOpen] = useState(false);
	const reduced = usePrefersReducedMotion();

	useEffect(() => {
		bindTouchTracking();
	}, []);

	const { refs, floatingStyles, context } = useFloating({
		open,
		onOpenChange: (next) => {
			if (next && usingTouch) return;
			setOpen(next);
		},
		placement,
		whileElementsMounted: autoUpdate,
		middleware: [offset(8), flip(), shift({ padding: 8 })],
	});

	const hover = useHover(context, {
		move: false,
		mouseOnly: true,
		delay: { open: 350, close: 120 },
		handleClose: safePolygon({ buffer: 4 }),
	});
	const focus = useFocus(context);
	const dismiss = useDismiss(context, { bubbles: { escapeKey: true } });
	const role = useRole(context, { role: "tooltip" });

	const { getReferenceProps, getFloatingProps } = useInteractions([hover, focus, dismiss, role]);
	const mergedRef = useMergeRefs([(node: HTMLElement | null) => refs.setReference(node), children.props.ref]);

	return (
		<>
			{cloneElement(children, {
				...getReferenceProps({ ref: mergedRef }),
			})}
			{open && (
				<FloatingPortal>
					<div
						ref={(node) => refs.setFloating(node)}
						style={floatingStyles}
						{...getFloatingProps()}
						className={`bg-popover text-popover-foreground border-border rounded-chip z-50 max-w-xs border px-2.5 py-1.5 text-xs shadow-md ${
							reduced ? "" : "transition-opacity duration-100"
						}`}
					>
						{label}
					</div>
				</FloatingPortal>
			)}
		</>
	);
}
