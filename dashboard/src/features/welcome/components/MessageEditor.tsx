import { zodResolver } from "@hookform/resolvers/zod";
import { WELCOME_LIMITS, WELCOME_PLACEHOLDERS, type WelcomePlaceholder } from "@testify/shared";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Field, FIELD, Warning } from "@/components/form";
import { Button } from "@/components/primitives";
import { PlaceholderHelp } from "@/features/welcome/components/PlaceholderHelp";
import { insertToken } from "@/features/welcome/welcome.utils";
import { cn } from "@/lib/cn";
import { markupWarning, sanitiseInput } from "@/lib/sanitise";

export function MessageEditor({
	id,
	label,
	saveLabel,
	draft,
	saved,
	disabled,
	onDraft,
	onSave,
	max = WELCOME_LIMITS.maxMessage,
	tokens = WELCOME_PLACEHOLDERS,
	children,
}: {
	id: string;
	label: string;
	saveLabel: string;
	draft: string;
	saved: string;
	disabled: boolean;
	onDraft: (draft: string) => void;
	onSave: (message: string) => void;
	max?: number;
	tokens?: readonly WelcomePlaceholder[];
	children?: ReactNode;
}): React.JSX.Element {
	const { t } = useTranslation();
	const textarea = useRef<HTMLTextAreaElement>(null);

	const schema = useMemo(
		() =>
			z.object({
				message: z
					.string()
					.max(max, t("welcome.tooLong"))
					.refine((value) => value.trim().length > 0),
			}),
		[max, t],
	);

	const { reset, setValue, handleSubmit } = useForm<{ message: string }>({
		resolver: zodResolver(schema),
		defaultValues: { message: draft },
		mode: "onChange",
	});

	useEffect(() => {
		reset({ message: draft });
	}, [draft, reset]);

	const dirty = draft !== saved;
	const tooLong = draft.length > max;
	const warning = markupWarning(draft);

	const submit = handleSubmit((values) => {
		if (!dirty) return;
		onSave(sanitiseInput(values.message));
	});

	function save(): void {
		void submit();
	}

	return (
		<Field label={label} htmlFor={id}>
			<textarea
				id={id}
				ref={textarea}
				rows={3}
				value={draft}
				disabled={disabled}
				onChange={(event) => {
					const next = event.target.value;
					setValue("message", next, { shouldDirty: true, shouldValidate: true });
					onDraft(next);
				}}
				onBlur={save}
				className={cn(FIELD, "resize-y font-mono", tooLong && "border-destructive")}
			/>
			{/* The counter is a status, not part of the field's name, so it sits after the control. */}
			<span className="text-muted-foreground text-xs tabular-nums" aria-live="polite">
				{t("common.partOf", { part: draft.length, whole: max })}
			</span>

			<PlaceholderHelp
				disabled={disabled}
				tokens={tokens}
				onInsert={(token) => {
					const next = insertToken(draft, token, textarea.current?.selectionStart ?? null);
					setValue("message", next, { shouldDirty: true, shouldValidate: true });
					onDraft(next);
					textarea.current?.focus();
				}}
			/>

			{warning !== null && <Warning>{warning}</Warning>}
			{tooLong && <Warning>{t("welcome.tooLong")}</Warning>}
			{dirty && !tooLong && (
				<div className="flex items-center gap-3">
					<Button onClick={save} disabled={draft.trim() === ""}>
						{saveLabel}
					</Button>
					<Button
						variant="ghost"
						onClick={() => {
							reset({ message: saved });
							onDraft(saved);
						}}
					>
						{t("common.discard")}
					</Button>
				</div>
			)}
			{children}
		</Field>
	);
}
