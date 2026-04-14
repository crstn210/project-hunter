"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface ManageSubscriptionButtonProps {
    isPro: boolean;
    customerId?: string | null;
    interval?: "weekly" | "monthly";
    label?: string;
    className?: string;
}

export function ManageSubscriptionButton({ isPro, customerId, interval, label, className }: ManageSubscriptionButtonProps) {
    const [loading, setLoading] = useState(false);
    const { toast } = useToast();

    const onClick = async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/billing", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ interval }),
            });
            const data = await res.json();

            if (data.url) {
                window.location.href = data.url;
            } else {
                throw new Error("Missing checkout session URL");
            }
        } catch (error) {
            toast({
                title: "Something went wrong.",
                description: "Please try again later.",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Button
            onClick={onClick}
            disabled={loading}
            className={`w-full sm:w-auto ${className || ""}`}
            variant={isPro ? "outline" : "default"}
        >
            {label || (isPro ? "Manage Subscription" : "Upgrade to Pro")}
        </Button>
    );
}
