import { createContext } from 'react';

/**
 * UI round U3: inside the panel column of the IC screen a Modal renders as a panel beside the monitor (not modal, no
 * overlay). Outside it (handover, interpretation, MDO, end of the case) a Modal stays a modal dialog.
 */
export const PanelSlot = createContext(false);
