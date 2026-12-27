const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_HEADER_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;

const LOCAL_HEADER_SIZE = 30;
const CENTRAL_HEADER_SIZE = 46;
const END_RECORD_SIZE = 22;

const VERSION_NEEDED = 20;
const UTF8_FILE_NAME_FLAG = 0x0800;
const STORE_METHOD = 0;
const DOS_TIME_00_00_00 = 0;
const DOS_DATE_1980_01_01 = 0x0021;
const CRC_POLYNOMIAL = 0xedb88320;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let value = i;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildLocalHeader(nameBytes, dataLength, checksum) {
  const header = new Uint8Array(LOCAL_HEADER_SIZE + nameBytes.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, LOCAL_HEADER_SIGNATURE, true);
  view.setUint16(4, VERSION_NEEDED, true);
  view.setUint16(6, UTF8_FILE_NAME_FLAG, true);
  view.setUint16(8, STORE_METHOD, true);
  view.setUint16(10, DOS_TIME_00_00_00, true);
  view.setUint16(12, DOS_DATE_1980_01_01, true);
  view.setUint32(14, checksum, true);
  view.setUint32(18, dataLength, true);
  view.setUint32(22, dataLength, true);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true);
  header.set(nameBytes, LOCAL_HEADER_SIZE);
  return header;
}

function buildCentralHeader(nameBytes, dataLength, checksum, localHeaderOffset) {
  const header = new Uint8Array(CENTRAL_HEADER_SIZE + nameBytes.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, CENTRAL_HEADER_SIGNATURE, true);
  view.setUint16(4, VERSION_NEEDED, true);
  view.setUint16(6, VERSION_NEEDED, true);
  view.setUint16(8, UTF8_FILE_NAME_FLAG, true);
  view.setUint16(10, STORE_METHOD, true);
  view.setUint16(12, DOS_TIME_00_00_00, true);
  view.setUint16(14, DOS_DATE_1980_01_01, true);
  view.setUint32(16, checksum, true);
  view.setUint32(20, dataLength, true);
  view.setUint32(24, dataLength, true);
  view.setUint16(28, nameBytes.length, true);
  view.setUint16(30, 0, true);
  view.setUint16(32, 0, true);
  view.setUint16(34, 0, true);
  view.setUint16(36, 0, true);
  view.setUint32(38, 0, true);
  view.setUint32(42, localHeaderOffset, true);
  header.set(nameBytes, CENTRAL_HEADER_SIZE);
  return header;
}

function buildEndRecord(entryCount, centralSize, centralOffset) {
  const record = new Uint8Array(END_RECORD_SIZE);
  const view = new DataView(record.buffer);
  view.setUint32(0, END_OF_CENTRAL_DIRECTORY_SIGNATURE, true);
  view.setUint16(4, 0, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, entryCount, true);
  view.setUint16(10, entryCount, true);
  view.setUint32(12, centralSize, true);
  view.setUint32(16, centralOffset, true);
  view.setUint16(20, 0, true);
  return record;
}

export function buildZipBlob(entries = []) {
  const encoder = new TextEncoder();
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
    const checksum = crc32(dataBytes);

    const localHeader = buildLocalHeader(nameBytes, dataBytes.length, checksum);
    localChunks.push(localHeader, dataBytes);
    centralChunks.push(buildCentralHeader(nameBytes, dataBytes.length, checksum, offset));
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralChunks.reduce((total, chunk) => total + chunk.length, 0);
  const endRecord = buildEndRecord(entries.length, centralSize, offset);

  return new Blob([...localChunks, ...centralChunks, endRecord], { type: "application/zip" });
}
