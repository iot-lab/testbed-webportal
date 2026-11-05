<template>
  <div class="xterm"></div>
</template>

<script>
import 'xterm/css/xterm.css'
import { Terminal } from 'xterm'
import { FitAddon } from 'xterm-addon-fit'

// props of the component which are not options of the terminal
const NOT_OPTIONS = ['node', 'expId', 'user', 'token']

export default {
  name: 'Terminal',

  props: {
    cols: Number,
    rows: Number,
    convertEol: Boolean,
    termName: String,
    cursorBlink: Boolean,
    cursorStyle: String,
    bellSound: String,
    bellStyle: String,
    enableBold: Boolean,
    fontFamily: String,
    fontSize: Number,
    fontWeight: String,
    fontWeightBold: String,
    lineHeight: Number,
    letterSpacing: Number,
    scrollback: Number,
    screenKeys: Boolean,
    debug: Boolean,
    macoptionsIsMeta: Boolean,
    cancelEvents: Boolean,
    disableStdin: Boolean,
    useFlowControl: Boolean,
    allowTransparency: Boolean,
    tabStopWidth: Number,
    theme: Object,

    node: String,
    expId: [String, Number],
    user: String,
    token: String,
  },

  data () {
    return {
      options: {
        cols: 80,
        rows: 20,
      },
      ws: undefined,
      attached: false,
    }
  },

  watch: {
    cols (c) {
      this.$terminal.resize(c, this.rows)
    },

    rows (r) {
      this.$terminal.resize(this.cols, r)
    },

    options: {
      handler (o) {
        Object.keys(o).forEach(key => {
          if (this[key] !== o[key]) this.$emit('update:' + key, o[key])
        })
      },
      deep: true,
    },
  },

  mounted () {
    // this.attach()
  },

  beforeDestroy () {
    this.disconnect()
    this.detach()
  },

  methods: {
    attach () {
      Object.keys(this.$props).forEach(key => this.$set(this.options, key, this[key]))
      let options = {}
      Object.keys(this.options)
        .filter(key => !NOT_OPTIONS.includes(key) && this.options[key] !== undefined)
        .forEach(key => { options[key] = this.options[key] })
      options.convertEol = true
      let term = new Terminal(options)
      this.$fitAddon = new FitAddon()
      term.loadAddon(this.$fitAddon)

      term.open(this.$el)
      this.$fitAddon.fit()
      this.attached = true

      if (this.buffer) term.write(this.buffer.replace(/\n/g, '\r\n') + '\r\n')

      term.textarea.addEventListener('blur', () => this.$emit('blur'))
      term.textarea.addEventListener('focus', () => this.$emit('focus'))
      term.onResize(size => {
        if (size.cols !== this.cols) this.$emit('update:cols', size.cols)
        if (size.rows !== this.rows) this.$emit('update:rows', size.rows)
      })
      term.onTitleChange(title => this.$emit('update:title', title))

      this.$terminal = term

      Object.keys(this.$props).forEach(key => this.$watch(key, val => { this.options[key] = val }))
    },
    detach () {
      if (this.$terminal) this.$terminal.dispose()
      this.attached = false
    },
    connect () {
      if (!this.token) {
        this.$terminal.write('Experiment token not found')
        return
      }
      let [nodeId, site] = this.node.split('.')
      let connType = this.node.startsWith('a8') ? 'ssh' : 'serial'

      let baseUrl = `wss://${process.env.VUE_APP_IOTLAB_HOST}:443/ws`
      let wsUrl = `${baseUrl}/${site}/${this.expId}/${nodeId}/${connType}`

      let ws = new WebSocket(wsUrl, [this.user, 'token', this.token])
      this.ws = ws
      let term = this.$terminal

      ws.onopen = (event) => {
        // this.$notify({text: 'Terminal connected to serial port', type: 'info'})

        let buffer = ''

        term.onKey(({key, domEvent: event}) => {
          if (connType === 'serial' && event.key === 'Backspace') {
            term.write('\b \b')
            buffer = buffer.slice(0, -1)
          } else if (event.key === 'Del') {
            term.write('\b \b')
          } else {
            term.write(key)
            if (event.key === 'Enter') {
              term.write('\n')
              ws.send(buffer + '\n')
              buffer = ''
            } else {
              buffer += key
            }
          }
        })
      }

      ws.onmessage = (event) => {
        term.write(event.data)
      }

      ws.onclose = (event) => {
        if (event.reason) {
          this.$notify({ text: `Closing terminal: ${event.reason}`, type: 'warning' })
        }
        this.detach()
      }

      ws.onerror = (event) => {
        this.$notify({ text: 'Terminal error', type: 'error' })
        this.detach()
      }
    },
    disconnect () {
      if (this.ws) this.ws.close()
    },
    fit () {
      this.$fitAddon.fit()
    },
    fit_ () {
      let parent = this.$el.parentNode
      let term = this.$terminal
      term.element.style.display = 'none'
      setTimeout(() => {
        this.$el.style.width = (parent.offsetWidth - this.$el.offsetLeft + parent.offsetLeft) + 'px'
        this.$el.style.height = (parent.offsetHeight - this.$el.offsetTop + parent.offsetTop) + 'px'
        this.$fitAddon.fit()
        term.element.style.display = ''
        term.refresh(0, term.rows - 1)
      }, 0)
    },
    focus () {
      this.$terminal.focus()
    },
    blur () {
      this.$terminal.blur()
    },
  },
}
</script>
