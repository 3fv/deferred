import { guard, isDefined, isPromise } from "@3fv/guard"

/** Where a `Deferred` is in its life. */
export enum DeferredStatus {
  /** Nothing has settled it yet. */
  PENDING = "PENDING",
  /** It was resolved. */
  FULFILLED = "FULFILLED",
  /** It was rejected. */
  REJECTED = "REJECTED",
  /** It was canceled before it settled. */
  CANCELED = "CANCELED"
}

/** The error a canceled `Deferred` rejects its promise with. */
const CanceledMessage = "Deferred was canceled"

/** Internal deferred state. */
interface DeferredState<T> {
  /** Resolves the promise. */
  resolve: (result?: T) => void
  /** Rejects the promise. */
  // any-boundary: a rejection reason may be any value
  reject: (err: any) => void
  /** Whether it was resolved, rejected or canceled. */
  isSettled: boolean
  /** Whether it was canceled. */
  isCancelled: boolean
  /** Whether it was rejected. */
  isRejected: boolean
  /** Whether it was resolved. */
  isFulfilled: boolean
  /** The value it was resolved with. */
  result: T
  /** The error it was rejected or canceled with. */
  err: Error
}

/**
 * A deferred promise that can be resolved or rejected
 * externally, ideal for functions like a promise timeout
 */
export class Deferred<T> {
  /**
   * Resolves after `millis` milliseconds.
   *
   * @param millis how long to wait
   */
  static async delay(millis: number): Promise<void> {
    const deferred = new Deferred<void>()
    setTimeout(() => deferred.resolve(), millis)
    await deferred.promise
  }

  /**
   * A deferred that is already resolved with `value`.
   *
   * @param value what the deferred resolves with
   */
  static resolve<T>(value?: T): Deferred<T> {
    const deferred = new Deferred<T>()
    deferred.resolve(value)
    return deferred
  }

  /**
   * A deferred handed to `callback` at once, the way a callback, event,
   * worker or timer source becomes a promise without `new Promise`:
   * `Deferred.useCallback<T>(deferred => source(value => deferred.resolve(value))).promise`.
   * A throw from `callback` (or a rejection, when it is async) rejects the
   * deferred unless it has settled already.
   */
  // unknown-boundary: a callback may return anything, a promise included
  static useCallback<T>(
    callback: (deferred: Deferred<T>) => unknown
  ): Deferred<T> {
    const deferred = new Deferred<T>()

    void guard(
      () => callback(deferred),
      error => deferred.reject(error)
    )
    return deferred
  }

  /** What has happened to the deferred. */
  private readonly state: DeferredState<T>

  /** The promise the deferred settles. */
  readonly promise: Promise<T>

  /**
   * @param promise a promise the deferred follows: it settles with it
   */
  constructor(promise?: Promise<T>) {
    this.state = {
      resolve: null,
      reject: null,
      isSettled: false,
      isCancelled: false,
      isRejected: false,
      isFulfilled: false,
      result: null,
      err: null
    }

    // promise-primitive: the deferred is built on the promise it exposes
    this.promise = new Promise<T>((resolve, reject) => {
      Object.assign(this.state, {
        resolve,
        reject
      })
    })

    if (!isDefined(promise)) {
      return
    }
    if (!isPromise(promise)) {
      throw Error(
        `An existing promise was provided to Deferred constructor, but it wasn't a valid promise`
      )
    }
    // promise-primitive: the deferred follows the promise it wraps
    promise.then(
      result => this.resolve(result),
      err => this.reject(err)
    )
  }

  /** Whether it was resolved. */
  isFulfilled(): boolean {
    return this.state.isFulfilled
  }

  /** Whether it was rejected. */
  isRejected(): boolean {
    return this.state.isRejected
  }

  /** Whether it was resolved, rejected or canceled. */
  isSettled(): boolean {
    return this.state.isSettled
  }

  /** Whether it was canceled. */
  isCancelled(): boolean {
    return this.state.isCancelled
  }

  /** Where the deferred is in its life. */
  status(): DeferredStatus {
    if (this.isCancelled()) {
      return DeferredStatus.CANCELED
    }
    if (!this.isSettled()) {
      return DeferredStatus.PENDING
    }
    return this.isFulfilled()
      ? DeferredStatus.FULFILLED
      : DeferredStatus.REJECTED
  }

  /**
   * Cancels the deferred: its promise rejects with an `Error`, and a later
   * `resolve`, `reject` or `cancel` does nothing. Nothing happens when it
   * has settled already.
   */
  cancel(): void {
    if (this.state.isSettled) {
      return
    }
    const err = Error(CanceledMessage)
    Object.assign(this.state, {
      isSettled: true,
      isCancelled: true,
      err
    })
    // promise-primitive: a canceled deferred nobody awaits is no unhandled rejection
    this.promise.catch(() => null)
    this.state.reject(err)
  }

  /**
   * Resolves the promise, unless the deferred has settled already.
   *
   * @param result what the promise resolves with
   */
  resolve(result?: T): void {
    if (!this.state.isSettled && !this.state.isCancelled) {
      Object.assign(this.state, {
        result: result,
        isSettled: true,
        isFulfilled: true
      })
      this.state.resolve(result)
    }
  }

  /**
   * Rejects the promise, unless the deferred has settled already.
   *
   * @param err why the promise rejects
   */
  // any-boundary: a rejection reason may be any value
  reject(err: any): void {
    if (!this.state.isSettled && !this.state.isCancelled) {
      Object.assign(this.state, {
        isSettled: true,
        isRejected: true,
        err
      })
      this.state.reject(err)
    }
  }

  /** The error it was rejected or canceled with. Throws until it settles. */
  get error(): Error {
    return this.getError()
  }

  /** The value it was resolved with. Throws until it settles. */
  get value(): T {
    return this.getResult()
  }

  /** The error it was rejected or canceled with. Throws until it settles. */
  getError(): Error {
    if (!this.isSettled())
      throw Error("Deferred promise is not settled, result is not available")
    return this.state.err
  }

  /** The value it was resolved with. Throws until it settles. */
  getResult(): T {
    if (!this.isSettled())
      throw Error("Deferred promise is not settled, result is not available")
    return this.state.result
  }
}

export default Deferred
