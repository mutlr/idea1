/** On iPhones, shared content arrives as an address of its own. It isn't a screen, so open Import. */
export const redirectSystemPath = ({ path }) => (String(path).includes('dataUrl=') ? '/import' : path);
