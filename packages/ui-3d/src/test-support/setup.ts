/** React warns on every update outside `act` unless the environment says it uses `act`. */
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
