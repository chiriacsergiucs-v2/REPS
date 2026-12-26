// What a dashboard widget tells the blocks inside it (DashboardHost): its name, which a retry button says to a screen
// reader, and whether the dashboard is being edited, when "Gata" is the screen's one primary button.
import { createContext } from 'react';

export const WidgetContext = createContext<{ name: string; editing: boolean } | null>(null);
