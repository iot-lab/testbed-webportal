import { iotlab } from '@/rest'
import { auth } from '@/auth'

vi.mock('@/rest')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('auth.js', () => {
  it('logs in an admin and stores the credentials', async () => {
    iotlab.getUserInfo.mockResolvedValue({login: 'alice', groups: ['admin', 'users']})
    await auth.doLogin('alice', 'secret')
    expect(iotlab.create).toHaveBeenCalledWith('alice', 'secret')
    expect(auth).toMatchObject({loggedIn: true, username: 'alice', isAdmin: true})
    expect(localStorage.setItem.mock.calls).toEqual([
      ['loggedIn', true],
      ['isAdmin', true],
      ['username', 'alice'],
      ['apiAuth', JSON.stringify({username: 'alice', password: 'secret'})],
    ])
  })

  it('logs in a user who is not an admin', async () => {
    iotlab.getUserInfo.mockResolvedValue({login: 'bob', groups: []})
    await auth.doLogin('bob', 'secret')
    expect(auth).toMatchObject({loggedIn: true, username: 'bob', isAdmin: false})
  })

  it('resets the session and rethrows when the login fails', async () => {
    const error = new Error('Request failed with status code 401')
    iotlab.getUserInfo.mockRejectedValue(error)
    await expect(auth.doLogin('alice', 'wrong')).rejects.toBe(error)
    expect(auth).toMatchObject({loggedIn: false, username: '', isAdmin: false})
    expect(localStorage.setItem).not.toHaveBeenCalled()
  })

  it('logs out and forgets the stored credentials', () => {
    auth.loggedIn = true
    auth.doLogout()
    expect(auth.loggedIn).toBe(false)
    expect(localStorage.removeItem.mock.calls.map(call => call[0])).toEqual(['loggedIn', 'apiAuth', 'isAdmin', 'username'])
  })

  it('restores the session of the local storage at load', async () => {
    const stored = {loggedIn: 'true', isAdmin: 'false', username: 'carol'}
    localStorage.getItem.mockImplementation(key => stored[key] || null)
    vi.resetModules()
    const restored = (await import('@/auth')).auth
    expect(restored).toMatchObject({loggedIn: true, isAdmin: false, username: 'carol'})
    localStorage.getItem.mockReset()
  })
})
