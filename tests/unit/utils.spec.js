import * as Utils from '@/utils'

describe('Utility "capitalize".', () => {
  it('capitalize each word in a string.', () => {
    expect(Utils.capitalize('toto TITI tutu')).toEqual('Toto TITI Tutu')
  })
})

describe('Utility "expandIds".', () => {
  it('expandIds "1-3+5+9" -> 1,2,3,5,9', () => {
    expect(Utils.expandIds('1')).toEqual([1])
    expect(Utils.expandIds('1+3')).toEqual([1, 3])
    expect(Utils.expandIds('1-3+5+9')).toEqual([1, 2, 3, 5, 9])
  })
})

describe('Utility "groupBy".', () => {
  it('groupBy items in array by their given property value', () => {
    expect(Utils.groupBy(['one', 'two', 'three'], 'length')).toEqual({3: ['one', 'two'], 5: ['three']})
  })
})

describe('Utility "replaceAll".', () => {
  it('replace all occurences of a substring in a string', () => {
    expect(Utils.replaceAll('toto', 'o', 'in')).toEqual('tintin')
  })
})

describe('Utility "pluralize".', () => {
  it('adds an s after a quantity above 1', () => {
    expect(Utils.pluralize(1, 'node')).toEqual('1 node')
    expect(Utils.pluralize(3, 'node')).toEqual('3 nodes')
  })
})

describe('Utility "expandIds" with duplicates.', () => {
  it('sorts the ids and removes the duplicates', () => {
    expect(Utils.expandIds('5+1-3+2')).toEqual([1, 2, 3, 5])
  })
})

describe('Utility "compressIds".', () => {
  it('writes ids as dash intervals, the opposite of expandIds', () => {
    expect(Utils.compressIds([])).toEqual('')
    expect(Utils.compressIds([7])).toEqual('7')
    expect(Utils.compressIds([1, 2, 3, 5, 9])).toEqual('1-3+5+9')
    expect(Utils.compressIds([10, 2, 1, 2, 9])).toEqual('1-2+9-10')
    expect(Utils.expandIds(Utils.compressIds([4, 5, 6, 12, 14, 15]))).toEqual([4, 5, 6, 12, 14, 15])
  })
})

describe('Utility "nodesToList".', () => {
  it('writes node addresses as lists of the CLI, one per site and board', () => {
    expect(Utils.nodesToList([])).toEqual([])
    expect(Utils.nodesToList([
      'm3-3.grenoble.iot-lab.info',
      'st-lrwan1-2.saclay.iot-lab.info',
      'm3-1.grenoble.iot-lab.info',
      'm3-2.grenoble.iot-lab.info',
      'a8-10.grenoble.iot-lab.info',
      'm3-7.grenoble.iot-lab.info',
    ])).toEqual(['grenoble,a8,10', 'grenoble,m3,1-3+7', 'saclay,st-lrwan1,2'])
  })
})

describe('Utility "listToNodes".', () => {
  it('gives the node addresses of lists of the CLI', () => {
    expect(Utils.listToNodes(['grenoble,m3,1-2+7', 'saclay,st-lrwan1,2'])).toEqual({
      addresses: [
        'm3-1.grenoble.iot-lab.info',
        'm3-2.grenoble.iot-lab.info',
        'm3-7.grenoble.iot-lab.info',
        'st-lrwan1-2.saclay.iot-lab.info',
      ],
      invalid: [],
    })
  })

  it('reads a space between the ids as a +', () => {
    expect(Utils.listToNodes(['grenoble,m3,1 3-4']).addresses).toEqual([
      'm3-1.grenoble.iot-lab.info',
      'm3-3.grenoble.iot-lab.info',
      'm3-4.grenoble.iot-lab.info',
    ])
  })

  it('gives a node once', () => {
    expect(Utils.listToNodes(['grenoble,m3,1-2', 'grenoble,m3,2-3']).addresses).toEqual([
      'm3-1.grenoble.iot-lab.info',
      'm3-2.grenoble.iot-lab.info',
      'm3-3.grenoble.iot-lab.info',
    ])
  })

  it('is the opposite of nodesToList', () => {
    const addresses = ['a8-10.grenoble.iot-lab.info', 'm3-1.grenoble.iot-lab.info', 'm3-2.grenoble.iot-lab.info', 'nrf52840dk-5.saclay.iot-lab.info']
    expect(Utils.listToNodes(Utils.nodesToList(addresses))).toEqual({addresses, invalid: []})
  })

  it('sets apart the entries that are not lists of nodes', () => {
    const entries = [
      'grenoble,m3',
      'grenoble,m3,',
      'grenoble,m3,a',
      'grenoble,m3,5-3',
      'grenoble,m3,1-99999',
      'grenoble,m3,1;2',
      'Grenoble,m3,1',
      '<b>,m3,1',
      '',
      null,
    ]
    expect(Utils.listToNodes(entries)).toEqual({addresses: [], invalid: entries})
    expect(Utils.listToNodes(['grenoble,m3,1', 'nodes']))
      .toEqual({addresses: ['m3-1.grenoble.iot-lab.info'], invalid: ['nodes']})
  })

  it('never gives more than 10000 nodes for an entry', () => {
    expect(Utils.listToNodes(['grenoble,m3,0-9999']).addresses).toHaveLength(10000)
  })
})

describe('Utility "sleep".', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('resolves after the given milliseconds', async () => {
    vi.useFakeTimers()
    let done = false
    const sleeping = Utils.sleep(1000).then(() => { done = true })
    await vi.advanceTimersByTimeAsync(999)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await sleeping
    expect(done).toBe(true)
  })
})

describe('Utility "md5Hash".', () => {
  it('computes the MD5 of strings', () => {
    expect(Utils.md5Hash('')).toEqual('d41d8cd98f00b204e9800998ecf8427e')
    expect(Utils.md5Hash('abc')).toEqual('900150983cd24fb0d6963f7d28e17f72')
    expect(Utils.md5Hash('The quick brown fox jumps over the lazy dog')).toEqual('9e107d9d372bb6826bd81d3542a419d6')
  })
})

describe('Utilities downloading files.', () => {
  let clicked

  beforeEach(() => {
    clicked = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      clicked.push({href: this.getAttribute('href'), download: this.getAttribute('download')})
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('downloads an object as JSON, then removes the link', () => {
    Utils.downloadObjectAsJson({id: 1}, 'nodes')
    expect(clicked).toEqual([{href: 'data:text/json;charset=utf-8,' + encodeURIComponent('{"id":1}'), download: 'nodes.json'}])
    expect(document.querySelectorAll('a')).toHaveLength(0)
  })

  it('downloads objects as CSV, one line each', () => {
    Utils.downloadObjectAsCsv([{id: 1, name: 'm3-1'}, {id: 2, name: 'a "b", c'}], 'nodes', {fields: ['id', 'name']})
    expect(clicked[0].download).toEqual('nodes.csv')
    const csv = decodeURIComponent(clicked[0].href.replace('data:text/csv;charset=utf-8,', ''))
    expect(csv).toEqual('"id","name"\n1,"m3-1"\n2,"a ""b"", c"')
  })

  it('downloads a binary file', () => {
    window.URL.createObjectURL = vi.fn(() => 'blob:firmware')
    Utils.downloadAsFile('firmware.elf', 'ELF')
    expect(clicked).toEqual([{href: 'blob:firmware', download: 'firmware.elf'}])
    expect(window.URL.createObjectURL.mock.calls[0][0].type).toEqual('application/octet-stream')
  })
})
