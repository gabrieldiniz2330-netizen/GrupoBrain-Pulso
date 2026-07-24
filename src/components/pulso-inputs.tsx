import * as React from "react";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const DARK_TRIGGER =
  "w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-foreground outline-none hover:border-white/20 focus:border-primary/50 data-[state=open]:border-primary/50 [&>svg]:opacity-60";

const DARK_CONTENT =
  "border-white/10 bg-[#0f0f10] text-foreground shadow-xl [&_[role=option]]:cursor-pointer";

export function PulsoSelect({
  value,
  onValueChange,
  placeholder,
  options,
  className,
}: {
  value: string;
  onValueChange: (v: string) => void;
  placeholder?: string;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger className={cn(DARK_TRIGGER, className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className={DARK_CONTENT}>
        {options.map((o) => (
          <SelectItem
            key={o.value}
            value={o.value}
            className="text-sm focus:bg-primary/15 focus:text-foreground data-[state=checked]:text-primary"
          >
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PulsoDatePicker({
  value,
  onChange,
  placeholder = "Selecionar data",
  className,
}: {
  value: string; // ISO YYYY-MM-DD
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const date = value ? parseISO(value) : undefined;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "w-full flex items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-left hover:border-white/20 focus:border-primary/50 focus:outline-none",
            !date && "text-muted-foreground",
            className,
          )}
        >
          <span>{date ? format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR }) : placeholder}</span>
          <CalendarIcon className="h-4 w-4 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-0 border-white/10 bg-[#0f0f10] shadow-xl"
      >
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => d && onChange(toISO(d))}
          initialFocus
          locale={ptBR}
          className={cn("p-3 pointer-events-auto")}
        />
      </PopoverContent>
    </Popover>
  );
}

function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}
function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
