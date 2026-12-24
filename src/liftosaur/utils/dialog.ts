

export function Dialog_alert(message: string): void {
  if (typeof window !== "undefined") {
    window.alert(message);
  }
}
