/** What a tab shows: fades in when the tab changes. Give each tab its own `key`. */
export function TabPanel({ children }: { children: React.ReactNode }) {
    return (
        <div
            data-tab-panel
            className="animate-in fade-in-0 flex flex-col gap-6 duration-(--motion-slow) ease-out"
        >
            {children}
        </div>
    );
}
