// Padrão único de botões do PULSO CRM.
// Baseado no visual das ações "AO VIVO / SAIR" da top bar.

export const BTN_MONO =
  "inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-mono tracking-widest uppercase text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors disabled:opacity-50";

export const BTN_MONO_ACTIVE =
  "inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-[10px] font-mono tracking-widest uppercase text-primary transition-colors";

export const BTN_ICON =
  "inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 h-7 w-7 text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors disabled:opacity-50";

export const BTN_ICON_DANGER =
  "inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 h-7 w-7 text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10 transition-colors";

export const BTN_PRIMARY =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-mono tracking-widest uppercase text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50";

export const BTN_PRIMARY_STYLE = {
  background: "var(--gradient-primary)",
} as const;
