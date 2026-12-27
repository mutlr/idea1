import { requireNativeModule } from 'expo';
/** Reads the text in a picture, on the phone itself. The code is in modules/text-reader. */
export const readImage = (uri) => requireNativeModule('TextReader').read(uri);
