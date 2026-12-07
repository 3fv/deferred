import { describe, expect, test } from "@jest/globals"
import DefaultDeferred, { Deferred, DeferredStatus } from "@3fv/deferred"

describe(`Deferred`, () => {
  test(`is the default export of the package`, () => {
    expect(DefaultDeferred).toBe(Deferred)
  })

  test(`getError`, async () => {
    const err = Error("WTF"),
      deferred = new Deferred<number>()
    deferred.reject(err)
    await expect(deferred.promise).rejects.toBe(err)
    expect(err).toBe(deferred.error)
    expect(deferred.status()).toBe(DeferredStatus.REJECTED)
  })

  test(`starts pending and throws until it settles`, () => {
    const deferred = new Deferred<number>()
    expect(deferred.status()).toBe(DeferredStatus.PENDING)
    expect(deferred.isSettled()).toBe(false)
    expect(() => deferred.getError()).toThrow("not settled")
    expect(() => deferred.getResult()).toThrow("not settled")
    expect(() => deferred.error).toThrow("not settled")
    expect(() => deferred.value).toThrow("not settled")
  })

  test(`delay waits for the time`, async () => {
    const started = Date.now()
    await Deferred.delay(20)
    expect(Date.now() - started).toBeGreaterThanOrEqual(15)
  })

  describe(`resolve`, () => {
    test(`static resolve gives a fulfilled deferred`, async () => {
      const deferred = Deferred.resolve(5)
      await expect(deferred.promise).resolves.toBe(5)
      expect(deferred.isFulfilled()).toBe(true)
      expect(deferred.status()).toBe(DeferredStatus.FULFILLED)
      expect(deferred.value).toBe(5)
    })

    test(`the first settle wins`, async () => {
      const deferred = new Deferred<number>()
      deferred.resolve(1)
      deferred.resolve(2)
      deferred.reject(Error("late"))
      await expect(deferred.promise).resolves.toBe(1)
      expect(deferred.isRejected()).toBe(false)
    })

    test(`a reject after a reject changes nothing`, async () => {
      const first = Error("first"),
        deferred = new Deferred<number>()
      deferred.reject(first)
      deferred.reject(Error("second"))
      await expect(deferred.promise).rejects.toBe(first)
      expect(deferred.error).toBe(first)
    })
  })

  describe(`cancel`, () => {
    test(`rejects the promise and reports canceled`, async () => {
      const deferred = new Deferred<number>()
      deferred.cancel()
      await expect(deferred.promise).rejects.toThrow("canceled")
      expect(deferred.isCancelled()).toBe(true)
      expect(deferred.isSettled()).toBe(true)
      expect(deferred.status()).toBe(DeferredStatus.CANCELED)
      expect(deferred.error.message).toContain("canceled")
    })

    test(`a canceled deferred ignores resolve and reject`, async () => {
      const deferred = new Deferred<number>()
      deferred.cancel()
      deferred.resolve(1)
      deferred.reject(Error("late"))
      await expect(deferred.promise).rejects.toThrow("canceled")
      expect(deferred.isFulfilled()).toBe(false)
      expect(deferred.isRejected()).toBe(false)
    })

    test(`a canceled deferred nobody awaits is no unhandled rejection`, async () => {
      const unhandled: Error[] = [],
        onUnhandled = (reason: Error) => unhandled.push(reason)
      process.on("unhandledRejection", onUnhandled)
      new Deferred<number>().cancel()
      await Deferred.delay(10)
      process.off("unhandledRejection", onUnhandled)
      expect(unhandled).toHaveLength(0)
    })

    test(`does nothing once it has settled`, async () => {
      const deferred = Deferred.resolve(3)
      deferred.cancel()
      await expect(deferred.promise).resolves.toBe(3)
      expect(deferred.isCancelled()).toBe(false)
      expect(deferred.status()).toBe(DeferredStatus.FULFILLED)
    })
  })

  describe(`wrapping an existing promise`, () => {
    test(`follows a promise that resolves`, async () => {
      const deferred = new Deferred<number>(Promise.resolve(8))
      await expect(deferred.promise).resolves.toBe(8)
      expect(deferred.status()).toBe(DeferredStatus.FULFILLED)
      expect(deferred.value).toBe(8)
    })

    test(`follows a promise that rejects`, async () => {
      const err = Error("wrapped"),
        deferred = new Deferred<number>(Promise.reject(err))
      await expect(deferred.promise).rejects.toBe(err)
      expect(deferred.status()).toBe(DeferredStatus.REJECTED)
      expect(deferred.error).toBe(err)
    })

    test(`follows a thenable`, async () => {
      const thenable = {
          then: (onFulfilled: (value: number) => void) => onFulfilled(9)
        } as Promise<number>,
        deferred = new Deferred<number>(thenable)
      await expect(deferred.promise).resolves.toBe(9)
    })

    test(`rejects a value that is no promise`, () => {
      expect(() => new Deferred<number>({} as Promise<number>)).toThrow(
        "wasn't a valid promise"
      )
    })
  })

  describe(`useCallback`, () => {
    test(`hands the deferred to the callback at once`, () => {
      let handed: Deferred<number> = null
      const deferred = Deferred.useCallback<number>(it => {
        handed = it
      })
      expect(handed).toBe(deferred)
      expect(deferred.status()).toBe(DeferredStatus.PENDING)
    })

    test(`resolves through a callback source`, async () => {
      const source = (done: (value: number) => void) =>
          setTimeout(() => done(42), 1),
        deferred = Deferred.useCallback<number>(it =>
          source(value => it.resolve(value))
        )
      await expect(deferred.promise).resolves.toBe(42)
      expect(deferred.value).toBe(42)
    })

    test(`rejects when the callback throws`, async () => {
      const err = Error("sync failure"),
        deferred = Deferred.useCallback<number>(() => {
          throw err
        })
      await expect(deferred.promise).rejects.toBe(err)
      expect(deferred.error).toBe(err)
    })

    test(`rejects when an async callback rejects`, async () => {
      const err = Error("async failure"),
        deferred = Deferred.useCallback<number>(async () => {
          await Deferred.delay(1)
          throw err
        })
      await expect(deferred.promise).rejects.toBe(err)
      expect(deferred.isRejected()).toBe(true)
    })

    test(`a throw after settling leaves the deferred fulfilled`, async () => {
      const deferred = Deferred.useCallback<number>(it => {
        it.resolve(7)
        throw Error("ignored")
      })
      await expect(deferred.promise).resolves.toBe(7)
      expect(deferred.status()).toBe(DeferredStatus.FULFILLED)
    })

    test(`a rejection after settling leaves the deferred fulfilled`, async () => {
      const deferred = Deferred.useCallback<number>(async it => {
        it.resolve(7)
        await Deferred.delay(1)
        throw Error("ignored")
      })
      await expect(deferred.promise).resolves.toBe(7)
      await Deferred.delay(5)
      expect(deferred.status()).toBe(DeferredStatus.FULFILLED)
    })
  })
})
