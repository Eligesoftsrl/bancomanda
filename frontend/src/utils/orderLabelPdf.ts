import { LabelInput } from './orderLabelTypes';

// L'app installata stampa con expo-print (misura 62 mm passata alla stampante): il PDF serve solo nel browser
export const isAppleTouch = () => false;
export const shareLabelPdf = async (_input: LabelInput) => {};
