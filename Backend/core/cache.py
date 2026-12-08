"""Result caching for the public APIs, with a copy on disk to fall back on."""
import functools
import json
import os
import threading
import time
from datetime import datetime, timezone

# Last good answers, kept across restarts. Safe to delete.
DIRECTORY = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".cache")
MAX_ENTRIES = 32  # keys come from request arguments, so bound them
RETRY_SECONDS = 30


def cached(seconds, keep=None):
    """
    Reuse results to stay inside the public APIs' rate limits.
    Successes are fresh for `seconds`; a rate-limit answer is kept until the source
    says to retry. Other failures are not cached.

    With `keep`, the last success is also saved to disk. Once it is no longer fresh it
    is returned at once, marked "stale" with "saved_at", for up to `keep` seconds,
    while a new copy is fetched in the background.
    """
    def decorate(fn):
        """Wrap one function with its own cache."""
        store = {}  # args -> (monotonic expiry, result)
        hold = {}  # args -> monotonic time before which a failed source is left alone
        refreshing = set()
        lock = threading.Lock()

        def path():
            """The file holding the saved results of this function."""
            return os.path.join(DIRECTORY, f"{fn.__module__}.{fn.__name__}.json")

        def saved():
            """Saved results by argument list; empty if missing or unreadable."""
            try:
                with open(path(), encoding="utf-8") as file:
                    return json.load(file)
            except (OSError, ValueError):
                return {}

        def save(key, result):
            """Add one result to the file, replacing it in one step so it is never half written."""
            with lock:
                entries = saved()
                entries.pop(key, None)
                entries[key] = {"at": time.time(), "result": result}
                while len(entries) > MAX_ENTRIES:
                    del entries[next(iter(entries))]
                try:
                    os.makedirs(DIRECTORY, exist_ok=True)
                    with open(path() + ".tmp", "w", encoding="utf-8") as file:
                        json.dump(entries, file)
                    os.replace(path() + ".tmp", path())
                except OSError:
                    pass  # a read-only disk only loses the copy kept across restarts

        def fetch(args):
            """Call the function and remember the answer."""
            result = fn(*args)
            failed = "error" in result
            ttl = result.get("retry_after_seconds", 0) if failed else seconds
            if ttl:
                if len(store) >= MAX_ENTRIES:
                    store.clear()
                    hold.clear()
                store[args] = (time.monotonic() + ttl, result)
            if failed:
                hold[args] = time.monotonic() + max(ttl, RETRY_SECONDS)
            elif keep:
                save(json.dumps(args), result)
            return result

        def refresh(args):
            """Fetch in the background and release the "already refreshing" mark."""
            try:
                fetch(args)
            finally:
                refreshing.discard(args)

        @functools.wraps(fn)
        def wrapper(*args):
            """Return a fresh, saved or newly fetched result."""
            hit = store.get(args)
            fresh = hit and time.monotonic() < hit[0]
            if fresh and "error" not in hit[1]:
                return hit[1]
            entry = saved().get(json.dumps(args)) if keep else None
            if entry:
                age = time.time() - entry["at"]
                if age < seconds:
                    return entry["result"]
                if age < keep:
                    with lock:
                        start = args not in refreshing and time.monotonic() >= hold.get(args, 0)
                        if start:
                            refreshing.add(args)
                    if start:
                        threading.Thread(target=refresh, args=(args,), daemon=True).start()
                    saved_at = datetime.fromtimestamp(entry["at"], timezone.utc).isoformat()
                    return {**entry["result"], "stale": True, "saved_at": saved_at}
            return hit[1] if fresh else fetch(args)

        def cache_clear():
            """Forget everything, in memory and on disk (used by the tests)."""
            store.clear()
            hold.clear()
            try:
                os.remove(path())
            except OSError:
                pass

        wrapper.cache_clear = cache_clear
        return wrapper
    return decorate
