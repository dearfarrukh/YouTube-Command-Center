import { encodeReport } from "./exports";
self.onmessage = ({ data }) => {
  const bytes = encodeReport(data.sheets, data.type);
  self.postMessage(bytes, { transfer: [bytes.buffer] });
};
