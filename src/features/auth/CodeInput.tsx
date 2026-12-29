import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

interface Props {
    id: string;
    value: string;
    onChange: (value: string) => void;
    /** Called with the code when all six numbers are there. */
    onComplete: (code: string) => void;
    disabled?: boolean;
}

/** Six boxes for the code from someone's phone. */
export default function CodeInput({ id, value, onChange, onComplete, disabled }: Props) {
    return (
        <InputOTP
            id={id} maxLength={6} value={value} onChange={onChange} onComplete={onComplete} disabled={disabled}
            autoFocus inputMode="numeric" autoComplete="one-time-code" pasteTransformer={(text) => text.replace(/\D/g, "")}
        >
            <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="h-11 w-11 bg-card text-base" />)}
            </InputOTPGroup>
        </InputOTP>
    );
}
