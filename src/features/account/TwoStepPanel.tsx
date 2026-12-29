import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Plus, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import ConfirmDelete from "@/components/ConfirmDelete";
import Notice from "@/components/Notice";
import Panel from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/AuthContext";
import { getDevices, removeDevice, type Device } from "@/features/auth/authService";
import { messageOf } from "@/lib/errors";
import { isSupabaseConfigured } from "@/lib/supabase";
import AddDeviceModal from "./AddDeviceModal";

export default function TwoStepPanel() {
    const { hasTwoStep, refreshAccount } = useAuth();
    const [devices, setDevices] = useState<Device[]>([]);
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<Device | null>(null);

    const load = useCallback(() => {
        if (isSupabaseConfigured) getDevices().then(setDevices).catch((e) => toast.error(messageOf(e)));
    }, []);
    useEffect(load, [load, hasTwoStep]);

    const remove = async (device: Device) => {
        try {
            await removeDevice(device.id);
            await refreshAccount();
            toast.success(devices.length === 1 ? "Two-step sign-in is off." : `${device.name} is removed.`);
        } catch (e) {
            toast.error(messageOf(e));
        }
        load();
    };

    return (
        <Panel title="Two-step sign-in" action={hasTwoStep && <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold status-resolved">On</span>}>
            {!isSupabaseConfigured ? (
                <p className="text-sm text-muted-foreground">In the demo there is nothing to protect, so you can open the demo logins without it.</p>
            ) : !hasTwoStep ? (
                <>
                    <p className="text-sm text-muted-foreground mb-4">
                        Besides your password, you type a code from your phone when you sign in. You need it to open the logins that are saved in your projects.
                    </p>
                    <Button className="gap-2" onClick={() => setAdding(true)}><ShieldCheck className="h-4 w-4" /> Turn it on</Button>
                </>
            ) : (
                <>
                    <ul className="space-y-3 mb-4">
                        {devices.map((device) => (
                            <li key={device.id} className="flex items-center gap-3 text-sm">
                                <Smartphone className="h-4 w-4 shrink-0 text-primary" />
                                <span className="flex-1 min-w-0">
                                    <span className="block font-medium text-foreground truncate">{device.name}</span>
                                    <span className="block text-xs text-muted-foreground">Added {format(device.addedAt, "d MMMM yyyy")}</span>
                                </span>
                                <Button variant="ghost" size="sm" onClick={() => setRemoving(device)}>{devices.length === 1 ? "Turn off" : "Remove"}</Button>
                            </li>
                        ))}
                    </ul>
                    {devices.length === 1 && (
                        <Notice className="mb-4">Add a second phone or tablet if you can. Then you can still sign in when you lose one.</Notice>
                    )}
                    <Button variant="outline" size="sm" className="gap-2" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add another phone</Button>
                </>
            )}

            {adding && <AddDeviceModal onClose={() => { setAdding(false); load(); }} />}
            <ConfirmDelete
                open={removing !== null} onOpenChange={(open) => { if (!open) setRemoving(null); }}
                title={devices.length === 1 ? "Turn off two-step sign-in?" : `Remove ${removing?.name}?`}
                text={devices.length === 1
                    ? "Your password alone is then enough to sign in, and you can't open saved logins until you turn it on again."
                    : "Its codes stop working for DevLog."}
                action={devices.length === 1 ? "Turn off" : "Remove"}
                onConfirm={() => { if (removing) remove(removing); }}
            />
        </Panel>
    );
}
