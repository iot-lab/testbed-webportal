import { decodeFrame, decodePacket, packetLine, packetDetails, hexDump } from '@/sniffer'

const NTP_JAN_1970 = 2208988800

function zep (frame, {channel = 11, lqi = 108, rssi = -62, seconds = 1000} = {}) {
  let buffer = new ArrayBuffer(32 + frame.length)
  let view = new DataView(buffer)
  let bytes = new Uint8Array(buffer)
  bytes.set([0x45, 0x58, 2, 1, channel], 0)
  bytes[8] = lqi
  view.setUint32(9, NTP_JAN_1970 + seconds)
  view.setUint32(13, 2147483648)
  view.setInt8(23, rssi)
  bytes[31] = frame.length
  bytes.set(frame, 32)
  return buffer
}

// data frame, short addresses, PAN compression, ack request
const DATA = [0x61, 0x88, 42, 0xcd, 0xab, 0xff, 0xff, 0x34, 0x12, 0x01, 0x02, 0xaa, 0xbb]
const ACK = [0x02, 0x00, 42, 0xaa, 0xbb]

describe('sniffer', () => {
  it('decodes a data frame', () => {
    expect(decodeFrame(Uint8Array.from(DATA))).toMatchObject({
      type: 'Data', seq: 42, pan: '0xabcd', dst: '0xffff', src: '0x1234', flags: ['ack request'], payloadSize: 2,
    })
  })

  it('decodes an ack', () => {
    expect(decodeFrame(Uint8Array.from(ACK))).toMatchObject({type: 'Ack', seq: 42, src: '', dst: ''})
  })

  it('decodes long addresses without PAN compression', () => {
    let long = [1, 2, 3, 4, 5, 6, 7, 8]
    let frame = [0x01, 0xcc, 1, 0x01, 0x00, ...long, 0x02, 0x00, ...long, 0xaa, 0xbb]
    let result = decodeFrame(Uint8Array.from(frame))
    expect(result.dst).toBe('08:07:06:05:04:03:02:01')
    expect(result.src).toBe('08:07:06:05:04:03:02:01')
    expect(result.pan).toBe('0x0001')
  })

  it('reports frames too short for their header', () => {
    expect(decodeFrame(Uint8Array.from([0x61, 0x88])).type).toBe('Malformed')
    expect(decodeFrame(Uint8Array.from([0x61, 0x88, 1, 0xcd, 0xab])).type).toBe('Malformed')
  })

  it('decodes a ZEP packet', () => {
    let packet = decodePacket(zep(DATA), 7)
    expect(packet).toMatchObject({number: 7, channel: 11, lqi: 108, rssi: -62, length: DATA.length, type: 'Data'})
    expect(packet.time).toBeCloseTo(1000.5)
  })

  it('refuses truncated packets', () => {
    expect(decodePacket(new ArrayBuffer(8), 1)).toBeNull()
    expect(decodePacket(zep(DATA).slice(0, 34), 1)).toBeNull()
  })

  it('formats a line', () => {
    let line = packetLine(decodePacket(zep(DATA), 1), 1000)
    expect(line).toBe('    1     0.500 ch11  -62 108 0x1234 -> 0xffff        Data       13 seq 42 [ack request]')
  })

  it('lists the fields', () => {
    let details = packetDetails(decodePacket(zep(DATA), 1))
    expect(details).toContain('Source: 0x1234')
    expect(details).toContain('Flags: ack request')
  })

  it('dumps bytes', () => {
    expect(hexDump(Uint8Array.from([0x41, 0x00]))).toEqual([`0000  41 00${' '.repeat(42)}  A.`])
  })
})
