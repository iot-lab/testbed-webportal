
// Return the firmware types allowed for a given node architecture

export const allowedFirmwares4Archi = function (archi) {
  archi = archi.split(':')[0].toLowerCase()
  switch (archi) {
    case 'a8':
    case 'rpi3':
    case 'pycom':
    case 'lora-gw':
    case 'rtl-sdr':
      return []
    case 'wsn430':
      return ['hex', 'ihex']
    default:
      return ['elf']
  }
}

// Node architectures booting a root filesystem image, which can boot an
// open Linux image of the user (iotlab-experiment submit -l ...,image=<ref>).
// The site decides in the end: a node that can't boot the image boots its
// default image (iot-lab-install, OPEN_LINUX_ROOTFS.md, User images).
const userImageArchis = ['a8', 'jetson-nano', 'jetson-orin', 'rpi4', 'rpi5']

export const canBootUserImage = function (archi) {
  return userImageArchis.includes(archi.split(':')[0].toLowerCase())
}

// OCI image reference of a user image, [registry/]path[:tag][@sha256:digest]
// (same check as the CLI and the testbed manager), e.g.
// docker.io/<namespace>/<image>:<tag>
const imageNameRe = new RegExp(
  '^(?:[a-z0-9.-]+(?::[0-9]+)?/)?' +
  '[a-z0-9]+(?:[._-][a-z0-9]+)*(?:/[a-z0-9]+(?:[._-][a-z0-9]+)*)*' +
  '(?::[A-Za-z0-9_][A-Za-z0-9_.-]{0,127})?(?:@sha256:[0-9a-f]{64})?$'
)

export const checkImageName = function (name) {
  return typeof name === 'string' && name.length <= 255 && imageNameRe.test(name)
}

// Extract archi from a string "archi:radio"
export const extractArchi = function (nodeArchi) {
  return nodeArchi.split(':')[0]
}

// Extract archi from a network_address "m3-1.lille.iot-lab.info"
export const extractArchiFromAddress = function (networkAddress) {
  return networkAddress.split('-')[0]
}

// List of existing experiment states
export const experimentStates = {
  all: 'Terminated,Stopped,Error,Running,Finishing,Resuming,toError,Waiting,Launching,Hold,toLaunch,toAckReservation,Suspended'.split(','),
  scheduled: 'Running,Finishing,Resuming,toError,Waiting,Launching,Hold,toLaunch,toAckReservation,Suspended'.split(','),
  completed: 'Terminated,Stopped,Error'.split(','),
  stoppable: 'Running,Launching,Waiting'.split(','),
}
