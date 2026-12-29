import { storedItem } from "@/shared/lib/storedItem";
import { AGE_KEY, isConfirmed } from "./gate";

const item = storedItem(AGE_KEY);

export const confirmAge = () => item.write(String(Date.now()));

/** `null` while rendering on the server, where the answer is unknown. */
export const useConfirmed = (): boolean | null => item.use(isConfirmed);
