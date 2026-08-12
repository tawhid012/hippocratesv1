"use client";

import { Loader2, CheckCircle2, XCircle, Circle, Save, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProviderDefinition, ProviderState, ProviderStatus } from "@/lib/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface ProviderConfigCardProps {
  provider: ProviderDefinition;
  state: ProviderState;
  onEnable: (enabled: boolean) => void;
  onApiKeyChange: (apiKey: string) => void;
  onTest: () => void;
  onSave: () => void;
}

function StatusIndicator({ status }: { status: ProviderStatus }) {
  const config = {
    connected: {
      icon: CheckCircle2,
      label: "Connected",
      className: "text-emerald-600",
      dot: "bg-emerald-500",
    },
    disconnected: {
      icon: Circle,
      label: "Disconnected",
      className: "text-muted-foreground",
      dot: "bg-muted-foreground/40",
    },
    testing: {
      icon: Loader2,
      label: "Testing...",
      className: "text-accent",
      dot: "bg-accent animate-pulse",
    },
    error: {
      icon: XCircle,
      label: "Connection Failed",
      className: "text-destructive",
      dot: "bg-destructive",
    },
    not_configured: {
      icon: Circle,
      label: "Not Configured",
      className: "text-muted-foreground/70",
      dot: "bg-muted-foreground/30",
    },
  }[status];

  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2">
      <div className={cn("h-1.5 w-1.5 rounded-full", config.dot)} />
      <Icon
        className={cn(
          "h-3.5 w-3.5",
          config.className,
          status === "testing" && "animate-spin"
        )}
        strokeWidth={2}
      />
      <span className={cn("text-[12px] font-medium", config.className)}>
        {config.label}
      </span>
    </div>
  );
}

export function ProviderConfigCard({
  provider,
  state,
  onEnable,
  onApiKeyChange,
  onTest,
  onSave,
}: ProviderConfigCardProps) {
  const Icon = provider.icon;
  const isTesting = state.status === "testing";

  return (
    <Card
      className={cn(
        "group overflow-hidden rounded-[1.45rem] border-0 transition-all duration-300 hover:-translate-y-0.5",
        state.enabled
          ? "ring-1 ring-accent/18 bg-white/76 shadow-[0_24px_70px_rgba(26,39,68,0.085)]"
          : "bg-white/46 shadow-[0_14px_42px_rgba(26,39,68,0.05)]"
      )}
    >
      <CardContent className="p-0">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-5">
          <div className="flex min-w-0 items-center gap-4">
            <div
              className={cn(
                "glass-control flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] transition-all duration-200 group-hover:scale-[1.03]",
                state.enabled ? "bg-accent/10 shadow-inner" : "bg-hippo-navy/[0.04]"
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5",
                  state.enabled ? "text-accent" : "text-muted-foreground/60"
                )}
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h3 className="text-[15px] font-semibold text-foreground/90">
                  {provider.name}
                </h3>
                {state.enabled && (
                  <Badge variant="success">Active</Badge>
                )}
              </div>
              <p className="text-[12px] text-muted-foreground/70 mt-0.5 leading-relaxed">
                {provider.description}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <Switch
              checked={state.enabled}
              onCheckedChange={onEnable}
              aria-label={`Enable ${provider.name}`}
            />
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/60">
              {state.enabled ? "Enabled" : "Disabled"}
            </span>
          </div>
        </div>

        {/* Config body */}
        <Separator className="bg-hippo-navy/[0.045]" />
        <div className="px-5 sm:px-6 py-5 space-y-5">
          <div className="space-y-2">
            <Label htmlFor={`${provider.id}-api-key`} className="text-[12px] text-muted-foreground">
              API Key
            </Label>
            <Input
              id={`${provider.id}-api-key`}
              type="password"
              placeholder={`Enter your ${provider.name} API key`}
              value={state.apiKey}
              onChange={(e) => onApiKeyChange(e.target.value)}
              disabled={isTesting}
              className="h-11 rounded-xl font-mono text-[13px] disabled:cursor-not-allowed disabled:bg-white/35"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <StatusIndicator status={state.status} />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onTest}
                disabled={!state.enabled || !state.apiKey || isTesting}
                className="h-9 rounded-xl text-[13px]"
              >
                {isTesting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                Test Connection
              </Button>
              <Button
                size="sm"
                onClick={onSave}
                disabled={!state.apiKey || isTesting}
                className="h-9 rounded-xl text-[13px]"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface FutureProviderCardProps {
  provider: ProviderDefinition;
}

export function FutureProviderCard({ provider }: FutureProviderCardProps) {
  const Icon = provider.icon;

  return (
    <Card className="rounded-[1.25rem] border-0 bg-white/34 opacity-80 shadow-[0_10px_32px_rgba(26,39,68,0.035)] transition-all duration-200 hover:-translate-y-px hover:opacity-90">
      <CardContent className="flex items-center justify-between px-5 sm:px-6 py-4">
        <div className="flex items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-hippo-navy/[0.03]">
            <Icon className="h-4.5 w-4.5 text-muted-foreground/50" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-[14px] font-medium text-foreground/70">{provider.name}</h3>
            <p className="text-[11px] text-muted-foreground/60 mt-0.5">{provider.description}</p>
          </div>
        </div>
        <Badge variant="upcoming">Coming Soon</Badge>
      </CardContent>
    </Card>
  );
}
