<template>
  <div>
    <div class="form-group">
      <label class="form-control-label">Recipients <small class="text-muted">(comma separated)</small></label>
      <input v-model="mail.to" name="recipients" class="form-control" type="text"
        placeholder="Recipients" v-validate="'required'"
        :class="{'is-invalid': errors.has('recipients') }">
      <div class="invalid-feedback" v-show="errors.has('recipients')" v-html="errors.first('recipients')">
      </div>
    </div>

    <div class="form-group">
      <label class="form-control-label">Subject</label>
      <input v-model="mail.subject" name="subject" class="form-control" type="text"
        placeholder="Subject" v-validate="'required'"
        :class="{'is-invalid': errors.has('subject') }">
      <div class="invalid-feedback" v-show="errors.has('subject')" v-html="errors.first('subject')">
      </div>
    </div>

    <div class="form-group">
      <textarea v-model="mail.message"
        name="message"
        class="form-control"
        rows="8"
        placeholder="Message"
        v-validate="'required'"
        :class="{'is-invalid': errors.has('message') }">
      </textarea>
      <div class="invalid-feedback" v-show="errors.has('message')">
        {{ errors.first('message') }}
      </div>
    </div>
  </div>
</template>

<script>
import $ from 'jquery'
import {iotlab} from '@/rest'

export default {
  name: 'EmailForm',

  props: {
    to: {
      // List of email addresses (comma separated)
      type: String,
      default: () => '',
    },
    subject: {
      // List of user fields to be hidden from the form
      type: String,
      default: () => '',
    },
    message: {
      // email body
      type: String,
      default: () => `Dear IoT-LAB user,



Regards,
The FIT IoT-LAB Team
https://www.iot-lab.info`,
    },
  },

  data () {
    return {
      // the fields edited, initialized by the props
      mail: {to: this.to, subject: this.subject, message: this.message},
    }
  },

  computed: {
    recipients () {
      return this.mail.to.split(',').map(email => email.trim())
    },
  },

  watch: {
    // the parent gives the recipients of another user
    to (value) { this.mail.to = value },
    subject (value) { this.mail.subject = value },
    message (value) { this.mail.message = value },
  },

  methods: {
    send () {
      return this.$validator.validateAll().then(async (valid) => {
        if (!valid) {
          return false
        }
        try {
          await iotlab.sendMail(this.recipients, this.mail.subject, this.mail.message)
          this.$notify({text: 'Email sent', type: 'success'})
          $('.email-user-modal').modal('hide')
        } catch (err) {
          this.$notify({text: 'An error occured', type: 'error'})
        }
        return true
      })
    },
  },
}
</script>
