import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { execFile, spawn } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
// node_modules/.pnpm/@intentic+base@1.486.0/node_modules/@intentic/base/dist/errors.js
var errorMessage = (error) => error instanceof Error ? error.message : String(error);
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
	const numericValues = Object.values(entries).filter((v) => typeof v === "number");
	return Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
}
function joinValues(array, separator = "|") {
	return array.map((val) => stringifyPrimitive(val)).join(separator);
}
function jsonStringifyReplacer(_, value) {
	if (typeof value === "bigint") return value.toString();
	return value;
}
var Cached = class {
	constructor(getter) {
		this._getter = getter;
		this._value = void 0;
	}
	get value() {
		const getter = this._getter;
		if (getter !== void 0) {
			this._value = getter();
			this._getter = void 0;
		}
		return this._value;
	}
};
function cached(getter) {
	return new Cached(getter);
}
function nullish(input) {
	return input === null || input === void 0;
}
function cleanRegex(source) {
	const start = source.startsWith("^") ? 1 : 0;
	const end = source.endsWith("$") ? source.length - 1 : source.length;
	return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
	const ratio = val / step;
	const roundedRatio = Math.round(ratio);
	const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
	if (Math.abs(ratio - roundedRatio) < tolerance) return 0;
	return ratio - roundedRatio;
}
function assignProp(target, prop, value) {
	Object.defineProperty(target, prop, {
		value,
		writable: true,
		enumerable: true,
		configurable: true
	});
}
/**
* Whichever object a def's `shape` currently answers from: the one the caller passed until the first read, the frozen copy after it.
*
* Its keys and descriptors read without invoking anything, which is what lets a discriminated union check its discriminator, and the cycle walk read a shape, without resolving a getter that references the schema being constructed. A def that answers `shape` from an accessor of its own has none.
*/
function rawShape(def) {
	const desc = Object.getOwnPropertyDescriptor(def, "shape");
	return desc?.get ? desc.get.raw : desc?.value;
}
function sourceShape(schema) {
	return rawShape(schema._zod.def) ?? schema._zod.def.shape;
}
function deferProp(target, key, getter) {
	Object.defineProperty(target, key, {
		get() {
			const value = getter();
			assignProp(this, key, value);
			return value;
		},
		enumerable: true,
		configurable: true
	});
}
function putProp(target, key, value) {
	if (key in target) assignProp(target, key, value);
	else target[key] = value;
}
/**
* Copies `keys` of `source`'s shape onto `target`, each value passed through `wrap`.
*
* A key the source has resolved is copied through now, so the derived shape states it outright and nothing has to resolve it to learn what it holds. A key the source still defers stays deferred, and reads back through the source's own `shape`, so it resolves once and both shapes get that one schema.
*/
function mirrorShape(target, source, keys, wrap) {
	const raw = sourceShape(source);
	for (const key of keys) {
		const desc = Object.getOwnPropertyDescriptor(raw, key);
		if (!desc.enumerable) continue;
		if (desc.get) deferProp(target, key, () => {
			const value = source._zod.def.shape[key];
			return wrap ? wrap(value, key) : value;
		});
		else putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
	}
}
function mirrorProps(target, source) {
	for (const key of Reflect.ownKeys(source)) {
		const desc = Object.getOwnPropertyDescriptor(source, key);
		if (!desc.enumerable) continue;
		if (desc.get) deferProp(target, key, () => source[key]);
		else putProp(target, key, desc.value);
	}
}
function mergeDefs(...defs) {
	const mergedDescriptors = {};
	for (const def of defs) {
		const descriptors = Object.getOwnPropertyDescriptors(def);
		Object.assign(mergedDescriptors, descriptors);
	}
	return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
	return JSON.stringify(str);
}
function slugify(input) {
	return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
	return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__*/ cached(() => {
	if (globalConfig.jitless) return false;
	if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) return false;
	try {
		new Function("");
		return true;
	} catch (_) {
		return false;
	}
});
function isPlainObject(o) {
	if (isObject(o) === false) return false;
	const ctor = o.constructor;
	if (ctor === void 0) return true;
	if (typeof ctor !== "function") return true;
	const prot = ctor.prototype;
	if (isObject(prot) === false) return false;
	if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) return false;
	return true;
}
function shallowClone(o) {
	if (isPlainObject(o)) return { ...o };
	if (Array.isArray(o)) return [...o];
	if (o instanceof Map) return new Map(o);
	if (o instanceof Set) return new Set(o);
	return o;
}
var propertyKeyTypes = /* @__PURE__*/ new Set([
	"string",
	"number",
	"symbol"
]);
function escapeRegex(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
	const cl = new inst._zod.constr(def ?? inst._zod.def);
	if (!def || params?.parent) cl._zod.parent = inst;
	return cl;
}
function normalizeParams(_params) {
	const params = _params;
	if (!params) return {};
	if (typeof params === "string") return { error: () => params };
	if (params?.message !== void 0) {
		if (params?.error !== void 0) throw new Error("Cannot specify both `message` and `error` params");
		params.error = params.message;
	}
	delete params.message;
	if (typeof params.error === "string") return {
		...params,
		error: () => params.error
	};
	return params;
}
function stringifyPrimitive(value) {
	if (typeof value === "bigint") return value.toString() + "n";
	if (typeof value === "string") return `"${value}"`;
	return `${value}`;
}
function optionalKeys(shape) {
	return Object.keys(shape).filter((k) => {
		return shape[k]._zod.optin !== void 0 && shape[k]._zod.optout === "optional";
	});
}
var NUMBER_FORMAT_RANGES = /*@__PURE__*/ (() => ({
	safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
	int32: [-0x80000000, 0x7fffffff],
	uint32: [0, 0xffffffff],
	float32: [-34028234663852886e22, 34028234663852886e22],
	float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}))();
var BIGINT_FORMAT_RANGES = {
	int64: [/* @__PURE__*/ BigInt("-9223372036854775808"), /* @__PURE__*/ BigInt("9223372036854775807")],
	uint64: [/* @__PURE__*/ BigInt(0), /* @__PURE__*/ BigInt("18446744073709551615")]
};
function pick(schema, mask) {
	const currDef = schema._zod.def;
	const checks = currDef.checks;
	if (checks && checks.length > 0) throw new Error(".pick() cannot be used on object schemas containing refinements");
	const newShape = {};
	mirrorShape(newShape, schema, maskedKeys(schema, mask));
	return clone(schema, mergeDefs(currDef, {
		shape: newShape,
		checks: []
	}));
}
function maskedKeys(schema, mask) {
	const raw = sourceShape(schema);
	const keys = [];
	for (const key of Reflect.ownKeys(mask)) {
		if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) throw new Error(`Unrecognized key: "${String(key)}"`);
		if (mask[key]) keys.push(key);
	}
	return keys;
}
function omit(schema, mask) {
	const currDef = schema._zod.def;
	const checks = currDef.checks;
	if (checks && checks.length > 0) throw new Error(".omit() cannot be used on object schemas containing refinements");
	const omitted = new Set(maskedKeys(schema, mask));
	const newShape = {};
	mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
	return clone(schema, mergeDefs(currDef, {
		shape: newShape,
		checks: []
	}));
}
function extend(schema, shape) {
	if (!isPlainObject(shape)) throw new Error("Invalid input to extend: expected a plain object");
	const checks = schema._zod.def.checks;
	if (checks && checks.length > 0) {
		const existingShape = sourceShape(schema);
		for (const key of Reflect.ownKeys(shape)) if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
	}
	return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
}
function extended(schema, shape) {
	const newShape = {};
	mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
	mirrorProps(newShape, shape);
	return newShape;
}
function safeExtend(schema, shape) {
	if (!isPlainObject(shape)) throw new Error("Invalid input to safeExtend: expected a plain object");
	return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
}
function merge(a, b) {
	if (!b?._zod?.def) throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
	if (a._zod.def.checks?.length) throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
	const newShape = {};
	mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
	mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
	return clone(a, mergeDefs(a._zod.def, {
		shape: newShape,
		get catchall() {
			return b._zod.def.catchall;
		},
		checks: b._zod.def.checks ?? []
	}));
}
function partial(Class, schema, mask, name = "partial") {
	const checks = schema._zod.def.checks;
	if (checks && checks.length > 0) throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
	const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
	const newShape = {};
	mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({
		type: "optional",
		innerType: value
	})));
	return clone(schema, mergeDefs(schema._zod.def, {
		shape: newShape,
		checks: []
	}));
}
function required(Class, schema, mask) {
	const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
	const newShape = {};
	mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => selected && !selected.has(key) ? value : new Class({
		type: "nonoptional",
		innerType: value
	}));
	return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
}
function aborted(x, startIndex = 0) {
	if (x.aborted === true) return true;
	for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue !== true) return true;
	return false;
}
function explicitlyAborted(x, startIndex = 0) {
	if (x.aborted === true) return true;
	for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue === false) return true;
	return false;
}
function prefixIssues(path, issues) {
	return issues.map((iss) => {
		var _a;
		(_a = iss).path ?? (_a.path = []);
		iss.path.unshift(path);
		return iss;
	});
}
function unwrapMessage(message) {
	return typeof message === "string" ? message : message?.message;
}
/** The leading size checks of `defChecks` that set an upper bound, each paired with it. */
function sizeCaps(defChecks) {
	const caps = [];
	for (const ch of defChecks ?? []) {
		const d = ch._zod.def;
		if (!/_(length|size)$|_equals$/.test(d.check)) break;
		const max = d.maximum ?? d.length ?? d.size;
		if (max >= 0) caps.push([max, ch]);
	}
	return caps;
}
function attachSchema(issues, start, inst) {
	var _a;
	for (let i = start; i < issues.length; i++) (_a = issues[i]).schema ?? (_a.schema = inst);
}
function finalizeIssue(iss, ctx, config) {
	var _a;
	const traits = iss.inst?._zod?.traits;
	if (traits?.has("$ZodType")) {
		if (traits.has("$ZodCheck")) (_a = iss).schema ?? (_a.schema = iss.inst);
		else iss.schema = iss.inst;
	}
	const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : void 0;
	const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
	const full = {};
	for (const k of Object.keys(iss)) {
		if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__") continue;
		full[k] = iss[k];
	}
	full.path ?? (full.path = []);
	full.message = message;
	if (ctx?.reportInput) full.input = iss.input;
	return full;
}
var highSurrogate = /[\uD800-\uDBFF]/;
function codePointLength(str) {
	const units = str.length;
	if (!highSurrogate.test(str)) return units;
	let count = units;
	for (let i = 0; i < units - 1; i++) if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
		count--;
		i++;
	}
	return count;
}
function getLengthableOrigin(input) {
	if (Array.isArray(input)) return "array";
	if (typeof input === "string") return "string";
	return "unknown";
}
function parsedType(data) {
	const t = typeof data;
	switch (t) {
		case "number": return Number.isNaN(data) ? "nan" : "number";
		case "object": {
			if (data === null) return "null";
			if (Array.isArray(data)) return "array";
			const obj = data;
			if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) return obj.constructor.name;
		}
	}
	return t;
}
function issue(...args) {
	const [iss, input, inst] = args;
	if (typeof iss === "string") return {
		message: iss,
		code: "custom",
		input,
		inst
	};
	return { ...iss };
}
/**
* Installs a trait's members on its prototype. Each value builds that member for the instance on first read; the built value shadows the accessor as an own property, so a detached `const { parse } = schema` keeps working.
*
* Call this from a `proto` initializer, which runs once per prototype — never per instance.
*/
function members(proto, table) {
	for (const key in table) {
		const desc = Object.getOwnPropertyDescriptor(table, key);
		if (desc.get) Object.defineProperty(proto, key, {
			...desc,
			enumerable: false
		});
		else defineBound(proto, key, desc.value);
	}
}
/** Shadows a prototype member with an own value, so a getter that builds from the instance runs once. */
function own(inst, key, value, enumerable = true) {
	Object.defineProperty(inst, key, {
		configurable: true,
		writable: true,
		enumerable,
		value
	});
	return value;
}
/** Like {@link own}, for a member that was never an own data property and has to stay out of `Object.keys`. */
function hide(inst, key, value) {
	return own(inst, key, value, false);
}
/** Adds members a table derives from the instance: each builds on first read and shadows as own data, and assignment shadows the same way, as when these were own properties. */
/* @__NO_SIDE_EFFECTS__ */
function derived(computes, table) {
	for (const key in computes) {
		const compute = computes[key];
		Object.defineProperty(table, key, {
			configurable: true,
			enumerable: true,
			get() {
				return own(this, key, compute(this));
			},
			set(value) {
				own(this, key, value);
			}
		});
	}
	return table;
}
function defineBound(proto, key, fn) {
	Object.defineProperty(proto, key, {
		configurable: true,
		get() {
			return this == null ? fn : own(this, key, fn.bind(this));
		},
		set(value) {
			own(this, key, value);
		}
	});
}
/** Returns the prototype to install on, or `undefined` if this group is already installed on it. */
function claim(inst, sentinel) {
	const proto = Object.getPrototypeOf(inst);
	return sentinel in proto ? void 0 : proto;
}
var installing;
var broke = false;
var breaker = {
	configurable: true,
	get() {
		broke = true;
	}
};
/**
* Installs a lazily-derived internal on the `_zod` prototype of `inst`'s
* constructor, computed from the internals object itself and cached there on
* first read. One accessor per constructor rather than one per instance.
*/
function defineLazyInternal(inst, key, compute) {
	const proto = Object.getPrototypeOf(inst._zod);
	if (key in proto && installing !== inst._zod) {
		installing = void 0;
		return;
	}
	installing = inst._zod;
	Object.defineProperty(proto, key, {
		configurable: true,
		get() {
			Object.defineProperty(this, key, breaker);
			const outer = broke;
			broke = false;
			try {
				const value = compute(this);
				if (broke) delete this[key];
				else Object.defineProperty(this, key, {
					configurable: true,
					writable: true,
					value
				});
				broke = broke || outer;
				return value;
			} catch (err) {
				delete this[key];
				broke = broke || outer;
				throw err;
			}
		},
		set(value) {
			Object.defineProperty(this, key, {
				configurable: true,
				writable: true,
				value
			});
		}
	});
}
/**
* Installs `key` on `inst`'s prototype, computed by `make` on first read and cached there as an own
* data property. One accessor per constructor rather than one per instance, because an own accessor
* puts every instance after the first into v8 dictionary mode. The key doubles as the sentinel.
*/
function installLazyProp(inst, key, make, enumerable) {
	const proto = claim(inst, key);
	if (!proto) return;
	Object.defineProperty(proto, key, {
		configurable: true,
		get() {
			const desc = {
				configurable: true,
				writable: true,
				enumerable,
				value: void 0
			};
			Object.defineProperty(this, key, desc);
			desc.value = make(this);
			Object.defineProperty(this, key, desc);
			return desc.value;
		},
		set(value) {
			Object.defineProperty(this, key, {
				configurable: true,
				writable: true,
				enumerable,
				value
			});
		}
	});
}
/** Marks the thunk `_catch` synthesises for a constant catch value. `Function.length` cannot tell that thunk from a user callback — rest and defaulted parameters both report arity 0 — and a user callback reads `ctx.error`, whose issues only finalize correctly against the caller's per-parse error map. Provenance can say what arity cannot. A plain string key rather than `Symbol.for`, whose call at module scope no bundler can prove pure — the same shape that anchored `urlCanParse` into every build. */
var CONSTANT_CATCH = "~constantCatch";
/** Wraps a constant catch value in a thunk tagged with {@link CONSTANT_CATCH}. */
function constantCatch(value) {
	const fn = () => value;
	fn[CONSTANT_CATCH] = true;
	return fn;
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/core.js
var _a$1;
var _zodDesc = {
	value: void 0,
	enumerable: false
};
var _E = "captureStackTrace" in Error ? Error : null;
function newError(Definition) {
	const E = _E;
	if (E) {
		const saved = E.stackTraceLimit;
		if (typeof saved === "number") {
			try {
				E.stackTraceLimit = 0;
			} catch {
				_E = null;
				return new Definition();
			}
			try {
				return new Definition();
			} finally {
				E.stackTraceLimit = saved;
			}
		}
	}
	return new Definition();
}
/* @__NO_SIDE_EFFECTS__ */
function $constructor(name, initializer, proto, params) {
	const zodProto = {};
	function Internals(def) {
		this.def = def;
		this.constr = _;
		this.traits = /* @__PURE__ */ new Set();
	}
	Internals.prototype = zodProto;
	const protoMembers = proto;
	const initialized = protoMembers && /* @__PURE__ */ new WeakSet();
	function init(inst, def) {
		if (!inst._zod) {
			_zodDesc.value = new Internals(def);
			try {
				Object.defineProperty(inst, "_zod", _zodDesc);
			} finally {
				_zodDesc.value = void 0;
			}
		} else if (inst._zod.traits.has(name)) return;
		inst._zod.traits.add(name);
		initializer(inst, def);
		if (initialized) {
			const own = Object.getPrototypeOf(inst);
			const ctorProto = inst._zod.constr.prototype;
			let up = own;
			while (up && up !== ctorProto) up = Object.getPrototypeOf(up);
			const target = up ?? own;
			if (!initialized.has(target)) {
				initialized.add(target);
				members(target, protoMembers);
			}
		}
		const proto = _.prototype;
		for (const k in proto) {
			if (!Object.prototype.hasOwnProperty.call(proto, k)) continue;
			if (!(k in inst)) inst[k] = proto[k].bind(inst);
		}
	}
	const Parent = params?.Parent ?? Object;
	class Definition extends Parent {}
	Object.defineProperty(Definition, "name", { value: name });
	function _(def) {
		const inst = params?.Parent ? newError(Definition) : this;
		init(inst, def);
		const deferred = inst._zod.deferred;
		if (deferred) {
			for (const fn of deferred) fn();
			inst._zod.deferred = void 0;
		}
		const pp = globalThis.__zod_globalConfig?.postProcessor;
		if (pp) pp(inst);
		return inst;
	}
	Object.defineProperty(_, "init", { value: init });
	Object.defineProperty(_, Symbol.hasInstance, { value: (inst) => {
		if (params?.Parent && inst instanceof params.Parent) return true;
		return inst?._zod?.traits?.has(name);
	} });
	Object.defineProperty(_, "name", { value: name });
	return _;
}
var $ZodAsyncError = class extends Error {
	constructor() {
		super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
	}
};
var $ZodEncodeError = class extends Error {
	constructor(name) {
		super(`Encountered unidirectional transform during encode: ${name}`);
		this.name = "ZodEncodeError";
	}
};
(_a$1 = globalThis).__zod_globalConfig ?? (_a$1.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
	if (newConfig) Object.assign(globalConfig, newConfig);
	return globalConfig;
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/errors.js
function _getMessage() {
	const internals = this._zod;
	internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
	return internals.message;
}
function _setMessage(value) {
	this._zod.message = value;
}
var _messageDesc = {
	get: _getMessage,
	set: _setMessage,
	enumerable: true,
	configurable: true
};
var _issuesDesc = {
	value: void 0,
	enumerable: false
};
var _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
var initializer$1 = (inst, def) => {
	inst.name = "$ZodError";
	_issuesDesc.value = def;
	Object.defineProperty(inst, "issues", _issuesDesc);
	_issuesDesc.value = void 0;
	Object.defineProperty(inst, "message", _messageDesc);
	const proto = Object.getPrototypeOf(inst);
	if (!_installedToString.has(proto)) {
		_installedToString.add(proto);
		Object.defineProperty(proto, "toString", {
			configurable: true,
			enumerable: false,
			get() {
				const value = () => this.message;
				Object.defineProperty(this, "toString", {
					value,
					configurable: true,
					writable: true
				});
				return value;
			},
			set(value) {
				Object.defineProperty(this, "toString", {
					value,
					configurable: true,
					writable: true
				});
			}
		});
	}
};
var $ZodError = /* @__PURE__ */ $constructor("$ZodError", initializer$1);
/** Get-or-create `obj[key]` as an own data property. A path segment naming an inherited member
* ("toString", "constructor") would otherwise read through to the prototype, and assigning
* "__proto__" would hit the setter instead of creating a key. */
function node(obj, key, make) {
	if (!Object.prototype.hasOwnProperty.call(obj, key)) {
		if (key === "__proto__") Object.defineProperty(obj, key, {
			value: make(),
			writable: true,
			enumerable: true,
			configurable: true
		});
		else obj[key] = make();
	}
	return obj[key];
}
function flattenError(error, mapper = (issue) => issue.message) {
	const fieldErrors = {};
	const formErrors = [];
	for (const sub of error.issues) if (sub.path.length > 0) node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
	else formErrors.push(mapper(sub));
	return {
		formErrors,
		fieldErrors
	};
}
function formatError(error, mapper = (issue) => issue.message) {
	const fieldErrors = { _errors: [] };
	const processError = (error, path = []) => {
		for (const issue of error.issues) if (issue.code === "invalid_union" && issue.errors.length) issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
		else if (issue.code === "invalid_key") processError({ issues: issue.issues }, [...path, ...issue.path]);
		else if (issue.code === "invalid_element") processError({ issues: issue.issues }, [...path, ...issue.path]);
		else {
			const fullpath = [...path, ...issue.path];
			if (fullpath.length === 0) fieldErrors._errors.push(mapper(issue));
			else {
				let curr = fieldErrors;
				let i = 0;
				while (i < fullpath.length) {
					const el = fullpath[i];
					const terminal = i === fullpath.length - 1;
					if (el === "_errors") {
						if (terminal) curr._errors.push(mapper(issue));
						i++;
						continue;
					}
					if (!Object.prototype.hasOwnProperty.call(curr, el)) Object.defineProperty(curr, el, {
						value: { _errors: [] },
						enumerable: true,
						writable: true,
						configurable: true
					});
					const node = curr[el];
					if (terminal) node._errors.push(mapper(issue));
					curr = node;
					i++;
				}
			}
		}
	};
	processError(error);
	return fieldErrors;
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/parse.js
function finalizeParams(callee, params) {
	return {
		callee: params?.callee ?? callee,
		Err: params?.Err
	};
}
var _parse = (_Err) => {
	const fn = (schema, value, _ctx, _params) => {
		const ctx = _ctx ? {
			..._ctx,
			async: false
		} : { async: false };
		const result = schema._zod.run({
			value,
			issues: []
		}, ctx);
		if (result instanceof Promise) throw new $ZodAsyncError();
		if (result.issues.length) {
			const e = new ((_params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
			captureStackTrace(e, _params?.callee ?? fn);
			throw e;
		}
		return result.value;
	};
	return fn;
};
var _parseAsync = (_Err) => {
	const fn = async (schema, value, _ctx, params) => {
		const ctx = _ctx ? {
			..._ctx,
			async: true
		} : { async: true };
		let result = schema._zod.run({
			value,
			issues: []
		}, ctx);
		if (result instanceof Promise) result = await result;
		if (result.issues.length) {
			const e = new ((params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
			captureStackTrace(e, params?.callee ?? fn);
			throw e;
		}
		return result.value;
	};
	return fn;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		async: false
	} : { async: false };
	const result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) throw new $ZodAsyncError();
	return result.issues.length ? failure(_Err, result.issues, ctx) : {
		success: true,
		data: result.value
	};
};
function failure(Err, issues, ctx) {
	let error;
	return {
		success: false,
		get error() {
			if (!error) {
				error = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
				issues = void 0;
				ctx = void 0;
			}
			return error;
		},
		set error(e) {
			error = e;
			issues = void 0;
			ctx = void 0;
		}
	};
}
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		async: true
	} : { async: true };
	let result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) result = await result;
	return result.issues.length ? failure(_Err, result.issues, ctx) : {
		success: true,
		data: result.value
	};
};
var COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
var COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
var validate = ((schema, value, _ctx) => {
	const validator = schema._zod.bag.validator;
	if (validator !== void 0) {
		if (validator(value) !== COMPILE_INVALID) return true;
		if (validator.definite === true && _ctx === void 0) return false;
	}
	return validateFallback(schema, value, _ctx);
});
function validateFallback(schema, value, _ctx) {
	const ctx = _ctx ? {
		..._ctx,
		async: false,
		abortEarly: true
	} : {
		async: false,
		abortEarly: true
	};
	const fallbackRun = schema._zod.bag.fallbackRun;
	let result;
	if (fallbackRun) {
		ctx[COMPILE_FALLBACK] = true;
		result = fallbackRun({
			value,
			issues: []
		}, ctx);
	} else result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) throw new $ZodAsyncError();
	return result.issues.length === 0;
}
var validateAsync$1 = async (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		async: true,
		abortEarly: true
	} : {
		async: true,
		abortEarly: true
	};
	let result = schema._zod.run({
		value,
		issues: []
	}, ctx);
	if (result instanceof Promise) result = await result;
	return result.issues.length === 0;
};
var _encode = (_Err) => {
	const parse = _parse(_Err);
	const fn = (schema, value, _ctx, _params) => {
		const ctx = _ctx ? {
			..._ctx,
			direction: "backward"
		} : { direction: "backward" };
		return parse(schema, value, ctx, finalizeParams(fn, _params));
	};
	return fn;
};
var _decode = (_Err) => {
	const parse = _parse(_Err);
	const fn = (schema, value, _ctx, _params) => {
		return parse(schema, value, _ctx, finalizeParams(fn, _params));
	};
	return fn;
};
var _encodeAsync = (_Err) => {
	const parseAsync = _parseAsync(_Err);
	const fn = async (schema, value, _ctx, _params) => {
		const ctx = _ctx ? {
			..._ctx,
			direction: "backward"
		} : { direction: "backward" };
		return await parseAsync(schema, value, ctx, finalizeParams(fn, _params));
	};
	return fn;
};
var _decodeAsync = (_Err) => {
	const parseAsync = _parseAsync(_Err);
	const fn = async (schema, value, _ctx, _params) => {
		return await parseAsync(schema, value, _ctx, finalizeParams(fn, _params));
	};
	return fn;
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		direction: "backward"
	} : { direction: "backward" };
	return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
	return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
	const ctx = _ctx ? {
		..._ctx,
		direction: "backward"
	} : { direction: "backward" };
	return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
	return _safeParseAsync(_Err)(schema, value, _ctx);
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/regexes.js
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link cuid2} instead.
* See https://github.com/paralleldrive/cuid.
*/
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
function nanoidOfLength(length) {
	return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
}
/** ISO 8601-1 duration regex. Does not support the 8601-2 extensions like negative durations or fractional/negative components. */
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
/** A regex for any UUID-like identifier: 8-4-4-4-12 hex pattern */
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
/** Returns a regex for validating an RFC 9562/4122 UUID.
*
* @param version Optionally specify a version 1-8. If no version is specified, all versions are supported. */
var uuid = (version) => {
	if (!version) return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
	return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
/** Practical email validation */
var email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji$1 = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
function emoji() {
	return new RegExp(_emoji$1, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
/** Anchors a pattern source. The interpolation lives here rather than at the call site because
* esbuild will not drop a `@__PURE__` call whose own argument interpolates a variable, but it
* will drop `anchor(dateSource)`. Keeping it inline pinned `date` into every bundle. */
function anchor(source) {
	return new RegExp(`^${source}$`);
}
var date$1 = /*@__PURE__*/ anchor(dateSource);
function timeSource(args) {
	const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
	return typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function time(args) {
	return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
	const opts = ["Z"];
	if (args.offset) opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
	const qualified = `${timeSource({
		precision: args.precision,
		seconds: true
	})}(?:${opts.join("|")})`;
	const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
	return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var anyString = /^[\s\S]{0,}$/;
var integer = /^-?\d+$/;
var number$1 = /^-?\d+(?:\.\d+)?$/;
var boolean$1 = /^(?:true|false)$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/checks.js
var $ZodCheck = /*@__PURE__*/ $constructor("$ZodCheck", (inst, def) => {
	var _a;
	inst._zod ?? (inst._zod = {});
	inst._zod.def = def;
	(_a = inst._zod).onattach ?? (_a.onattach = []);
});
/** Default `when` for length-based checks: run only on non-nullish values with a `length`. */
var _whenHasLength = (payload) => {
	const val = payload.value;
	return !nullish(val) && val.length !== void 0;
};
var numericOriginMap = {
	number: "number",
	bigint: "bigint",
	object: "date"
};
var $ZodCheckLessThan = /*@__PURE__*/ $constructor("$ZodCheckLessThan", (inst, def) => {
	$ZodCheck.init(inst, def);
	const origin = numericOriginMap[typeof def.value];
	inst._zod.check = (payload) => {
		if (def.inclusive ? payload.value <= def.value : payload.value < def.value) return;
		payload.issues.push({
			origin: numericOriginMap[typeof payload.value] ?? origin,
			code: "too_big",
			maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
			input: payload.value,
			inclusive: def.inclusive,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckGreaterThan = /*@__PURE__*/ $constructor("$ZodCheckGreaterThan", (inst, def) => {
	$ZodCheck.init(inst, def);
	const origin = numericOriginMap[typeof def.value];
	inst._zod.check = (payload) => {
		if (def.inclusive ? payload.value >= def.value : payload.value > def.value) return;
		payload.issues.push({
			origin: numericOriginMap[typeof payload.value] ?? origin,
			code: "too_small",
			minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
			input: payload.value,
			inclusive: def.inclusive,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckMultipleOf = /*@__PURE__*/ $constructor("$ZodCheckMultipleOf", (inst, def) => {
	$ZodCheck.init(inst, def);
	inst._zod.check = (payload) => {
		if (typeof payload.value !== typeof def.value) throw new Error("Cannot mix number and bigint in multiple_of check.");
		if (typeof payload.value === "bigint" ? def.value !== BigInt(0) && payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0) return;
		payload.issues.push({
			origin: typeof payload.value,
			code: "not_multiple_of",
			divisor: def.value,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckNumberFormat = /*@__PURE__*/ $constructor("$ZodCheckNumberFormat", (inst, def) => {
	$ZodCheck.init(inst, def);
	def.format = def.format || "float64";
	const isInt = def.format?.includes("int");
	const origin = isInt ? "int" : "number";
	const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
	inst._zod.check = (payload) => {
		const input = payload.value;
		if (isInt) {
			if (!Number.isInteger(input)) {
				payload.issues.push({
					expected: origin,
					format: def.format,
					code: "invalid_type",
					continue: false,
					input,
					inst
				});
				return;
			}
			if (!Number.isSafeInteger(input)) {
				if (input > 0) payload.issues.push({
					input,
					code: "too_big",
					maximum: Number.MAX_SAFE_INTEGER,
					note: "Integers must be within the safe integer range.",
					inst,
					origin,
					inclusive: true,
					continue: !def.abort
				});
				else payload.issues.push({
					input,
					code: "too_small",
					minimum: Number.MIN_SAFE_INTEGER,
					note: "Integers must be within the safe integer range.",
					inst,
					origin,
					inclusive: true,
					continue: !def.abort
				});
				return;
			}
		}
		if (input < minimum) payload.issues.push({
			origin: "number",
			input,
			code: "too_small",
			minimum,
			inclusive: true,
			inst,
			continue: !def.abort
		});
		if (input > maximum) payload.issues.push({
			origin: "number",
			input,
			code: "too_big",
			maximum,
			inclusive: true,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckMaxLength = /*@__PURE__*/ $constructor("$ZodCheckMaxLength", (inst, def) => {
	var _a;
	$ZodCheck.init(inst, def);
	(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
	inst._zod.check = (payload) => {
		const input = payload.value;
		const units = input.length;
		if ((typeof input === "string" && units > def.maximum ? codePointLength(input) : units) <= def.maximum) return;
		const origin = getLengthableOrigin(input);
		payload.issues.push({
			origin,
			code: "too_big",
			maximum: def.maximum,
			inclusive: true,
			input,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckMinLength = /*@__PURE__*/ $constructor("$ZodCheckMinLength", (inst, def) => {
	var _a;
	$ZodCheck.init(inst, def);
	(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
	inst._zod.check = (payload) => {
		const input = payload.value;
		const units = input.length;
		if ((typeof input === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units) >= def.minimum) return;
		const origin = getLengthableOrigin(input);
		payload.issues.push({
			origin,
			code: "too_small",
			minimum: def.minimum,
			inclusive: true,
			input,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckLengthEquals = /*@__PURE__*/ $constructor("$ZodCheckLengthEquals", (inst, def) => {
	var _a;
	$ZodCheck.init(inst, def);
	(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
	inst._zod.check = (payload) => {
		const input = payload.value;
		const units = input.length;
		const length = typeof input === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
		if (length === def.length) return;
		const origin = getLengthableOrigin(input);
		const tooBig = length > def.length;
		payload.issues.push({
			origin,
			...tooBig ? {
				code: "too_big",
				maximum: def.length
			} : {
				code: "too_small",
				minimum: def.length
			},
			inclusive: true,
			exact: true,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckStringFormat = /*@__PURE__*/ $constructor("$ZodCheckStringFormat", (inst, def) => {
	var _a, _b;
	$ZodCheck.init(inst, def);
	if (def.pattern) (_a = inst._zod).check ?? (_a.check = (payload) => {
		def.pattern.lastIndex = 0;
		if (def.pattern.test(payload.value)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: def.format,
			input: payload.value,
			...def.pattern ? { pattern: def.pattern.toString() } : {},
			inst,
			continue: !def.abort
		});
	});
	else (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /*@__PURE__*/ $constructor("$ZodCheckRegex", (inst, def) => {
	$ZodCheckStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		def.pattern.lastIndex = 0;
		if (def.pattern.test(payload.value)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "regex",
			input: payload.value,
			pattern: def.pattern.toString(),
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckLowerCase = /*@__PURE__*/ $constructor("$ZodCheckLowerCase", (inst, def) => {
	def.pattern ?? (def.pattern = lowercase);
	$ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /*@__PURE__*/ $constructor("$ZodCheckUpperCase", (inst, def) => {
	def.pattern ?? (def.pattern = uppercase);
	$ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /*@__PURE__*/ $constructor("$ZodCheckIncludes", (inst, def) => {
	$ZodCheck.init(inst, def);
	const escapedRegex = escapeRegex(def.includes);
	def.pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
	inst._zod.check = (payload) => {
		if (payload.value.includes(def.includes, def.position)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "includes",
			includes: def.includes,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckStartsWith = /*@__PURE__*/ $constructor("$ZodCheckStartsWith", (inst, def) => {
	$ZodCheck.init(inst, def);
	const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
	def.pattern ?? (def.pattern = pattern);
	inst._zod.check = (payload) => {
		if (payload.value.startsWith(def.prefix)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "starts_with",
			prefix: def.prefix,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckEndsWith = /*@__PURE__*/ $constructor("$ZodCheckEndsWith", (inst, def) => {
	$ZodCheck.init(inst, def);
	const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
	def.pattern ?? (def.pattern = pattern);
	inst._zod.check = (payload) => {
		if (payload.value.endsWith(def.suffix)) return;
		payload.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "ends_with",
			suffix: def.suffix,
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCheckOverwrite = /*@__PURE__*/ $constructor("$ZodCheckOverwrite", (inst, def) => {
	$ZodCheck.init(inst, def);
	inst._zod.check = (payload) => {
		payload.value = def.tx(payload.value);
	};
});
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/doc.js
var Doc = class {
	constructor(args = [], closed = {}) {
		this.content = [];
		this.indent = 0;
		this.args = args;
		this.closed = closed;
	}
	indented(fn) {
		this.indent += 1;
		try {
			fn(this);
		} finally {
			this.indent -= 1;
		}
	}
	write(arg) {
		if (typeof arg === "function") {
			arg(this, { execution: "sync" });
			arg(this, { execution: "async" });
			return;
		}
		const lines = arg.split("\n").filter((x) => x);
		const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
		const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
		for (const line of dedented) this.content.push(line);
	}
	compile() {
		const F = Function;
		const content = this?.content ?? [``];
		return new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {\n${content.join("\n")}\n};`)(...Object.values(this.closed));
	}
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/versions.js
var version = {
	major: 4,
	minor: 6,
	patch: 7
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/schemas.js
var $ZodType = /*@__PURE__*/ $constructor("$ZodType", (inst, def) => {
	var _a;
	inst ?? (inst = {});
	inst._zod.def = def;
	inst._zod.bag = inst._zod.bag || {};
	inst._zod.version = version;
	const defChecks = inst._zod.def.checks;
	const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
	for (const ch of checks) for (const fn of ch._zod.onattach) fn(inst);
	if (checks.length === 0) {
		(_a = inst._zod).deferred ?? (_a.deferred = []);
		inst._zod.deferred?.push(() => {
			inst._zod.run = inst._zod.parse;
		});
	} else {
		const runChecks = (payload, checks, ctx) => {
			if (payload.memo) return payload;
			let isAborted = aborted(payload);
			let asyncResult;
			for (const ch of checks) {
				if (ch._zod.def.when) {
					if (explicitlyAborted(payload)) continue;
					if (!ch._zod.def.when(payload)) continue;
				} else if (isAborted) continue;
				const currLen = payload.issues.length;
				const _ = ch._zod.check(payload);
				if (_ instanceof Promise && ctx?.async === false) throw new $ZodAsyncError();
				if (asyncResult || _ instanceof Promise) asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
					await _;
					if (payload.issues.length === currLen) return;
					attachSchema(payload.issues, currLen, inst);
					if (!isAborted) isAborted = aborted(payload, currLen);
				});
				else {
					if (payload.issues.length === currLen) continue;
					attachSchema(payload.issues, currLen, inst);
					if (!isAborted) isAborted = aborted(payload, currLen);
				}
			}
			if (asyncResult) return asyncResult.then(() => {
				return payload;
			});
			return payload;
		};
		const handleCanaryResult = (canary, payload, ctx) => {
			if (aborted(canary)) {
				canary.aborted = true;
				return canary;
			}
			const checkResult = runChecks(payload, checks, ctx);
			if (checkResult instanceof Promise) {
				if (ctx.async === false) throw new $ZodAsyncError();
				return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
			}
			return inst._zod.parse(checkResult, ctx);
		};
		inst._zod.run = (payload, ctx) => {
			if (ctx.skipChecks) return inst._zod.parse(payload, ctx);
			if (ctx.direction === "backward") {
				const canary = inst._zod.parse({
					value: payload.value,
					issues: []
				}, {
					...ctx,
					skipChecks: true
				});
				if (canary instanceof Promise) return canary.then((canary) => {
					return handleCanaryResult(canary, payload, ctx);
				});
				return handleCanaryResult(canary, payload, ctx);
			}
			const result = inst._zod.parse(payload, ctx);
			if (result instanceof Promise) {
				if (ctx.async === false) throw new $ZodAsyncError();
				return result.then((result) => runChecks(result, checks, ctx));
			}
			return runChecks(result, checks, ctx);
		};
	}
}, {
	get "~standard"() {
		return hide(this, "~standard", standardProps(this));
	},
	set "~standard"(value) {
		own(this, "~standard", value);
	}
});
/** The Standard Schema surface for `inst`. Shared so wrappers can extend it without forcing it. */
var toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
async function validateAsync(inst, value) {
	const ctx = { async: true };
	return toStandardResult(await inst._zod.run({
		value,
		issues: []
	}, ctx), ctx);
}
function standardProps(inst) {
	return {
		validate: (value) => {
			const ctx = { async: false };
			try {
				const r = inst._zod.run({
					value,
					issues: []
				}, ctx);
				if (!(r instanceof Promise)) return toStandardResult(r, ctx);
			} catch (_) {}
			return validateAsync(inst, value);
		},
		vendor: "zod",
		version: 1
	};
}
var $ZodString = /*@__PURE__*/ $constructor("$ZodString", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.pattern = def.pattern ?? anyString;
	inst._zod.parse = (payload, _) => {
		if (def.coerce) try {
			payload.value = String(payload.value);
		} catch (_) {}
		if (typeof payload.value === "string") return payload;
		payload.issues.push({
			expected: "string",
			code: "invalid_type",
			input: payload.value,
			inst
		});
		return payload;
	};
});
var $ZodStringFormat = /*@__PURE__*/ $constructor("$ZodStringFormat", (inst, def) => {
	$ZodCheckStringFormat.init(inst, def);
	$ZodString.init(inst, def);
});
var $ZodGUID = /*@__PURE__*/ $constructor("$ZodGUID", (inst, def) => {
	def.pattern ?? (def.pattern = guid);
	$ZodStringFormat.init(inst, def);
});
var $ZodUUID = /*@__PURE__*/ $constructor("$ZodUUID", (inst, def) => {
	if (def.version) {
		const v = {
			v1: 1,
			v2: 2,
			v3: 3,
			v4: 4,
			v5: 5,
			v6: 6,
			v7: 7,
			v8: 8
		}[def.version];
		if (v === void 0) throw new Error(`Invalid UUID version: "${def.version}"`);
		def.pattern ?? (def.pattern = uuid(v));
	} else def.pattern ?? (def.pattern = uuid());
	$ZodStringFormat.init(inst, def);
});
var $ZodEmail = /*@__PURE__*/ $constructor("$ZodEmail", (inst, def) => {
	def.pattern ?? (def.pattern = email);
	$ZodStringFormat.init(inst, def);
});
function canParseURL(input) {
	try {
		if (typeof URL !== "undefined" && typeof URL.canParse === "function") return URL.canParse(input);
		new URL(input);
		return true;
	} catch {
		return false;
	}
}
function validateURL(trimmed, def) {
	if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) return canParseURL(trimmed) || 2;
	return parseURLObject(trimmed, def);
}
/** Parses a URL while preserving the non-normalizing HTTP guard. */
function parseURLObject(trimmed, def) {
	if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) return 1;
	try {
		if (typeof URL !== "undefined") {
			const URLStatic = URL;
			if (typeof URLStatic.parse === "function") return URLStatic.parse(trimmed) ?? 2;
		}
		return new URL(trimmed);
	} catch {
		return 2;
	}
}
var asciiTabOrNewline = /[\t\n\r]/g;
/** The URL parser deletes every ASCII tab, LF and CR from its input before it parses, so `new URL("https://exa\nmple.com")` reports on `example.com`. Applying the same deletion to the returned value closes the half of that divergence which can move the host; the parser's other rewrite, stripping C0 controls at the edges, cannot. */
function stripTabAndNewline(value) {
	return value.replace(asciiTabOrNewline, "");
}
function urlHostnameOk(url, hostname) {
	hostname.lastIndex = 0;
	return hostname.test(url.hostname);
}
function urlProtocolOk(url, protocol) {
	protocol.lastIndex = 0;
	return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
}
var $ZodURL = /*@__PURE__*/ $constructor("$ZodURL", (inst, def) => {
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		try {
			const trimmed = payload.value.trim();
			const url = validateURL(trimmed, def);
			if (url === 1) {
				payload.issues.push({
					code: "invalid_format",
					format: "url",
					note: "Invalid URL format",
					input: payload.value,
					inst,
					continue: !def.abort
				});
				return;
			}
			if (url === 2) {
				payload.issues.push({
					code: "invalid_format",
					format: "url",
					input: payload.value,
					inst,
					continue: !def.abort
				});
				return;
			}
			if (url === true) {
				payload.value = stripTabAndNewline(trimmed);
				return;
			}
			if (def.hostname && !urlHostnameOk(url, def.hostname)) payload.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid hostname",
				pattern: def.hostname.source,
				input: payload.value,
				inst,
				continue: !def.abort
			});
			if (def.protocol && !urlProtocolOk(url, def.protocol)) payload.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid protocol",
				pattern: def.protocol.source,
				input: payload.value,
				inst,
				continue: !def.abort
			});
			payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
			return;
		} catch (_) {
			payload.issues.push({
				code: "invalid_format",
				format: "url",
				input: payload.value,
				inst,
				continue: !def.abort
			});
		}
	};
});
var $ZodEmoji = /*@__PURE__*/ $constructor("$ZodEmoji", (inst, def) => {
	def.pattern ?? (def.pattern = emoji());
	$ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /*@__PURE__*/ $constructor("$ZodNanoID", (inst, def) => {
	if (def.length !== void 0 && (!Number.isInteger(def.length) || def.length < 1)) throw new Error(`Invalid nanoid length: ${def.length}`);
	def.pattern ?? (def.pattern = def.length === void 0 ? nanoid : nanoidOfLength(def.length));
	$ZodStringFormat.init(inst, def);
});
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link $ZodCUID2} instead.
* See https://github.com/paralleldrive/cuid.
*/
var $ZodCUID = /*@__PURE__*/ $constructor("$ZodCUID", (inst, def) => {
	def.pattern ?? (def.pattern = cuid);
	$ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /*@__PURE__*/ $constructor("$ZodCUID2", (inst, def) => {
	def.pattern ?? (def.pattern = cuid2);
	$ZodStringFormat.init(inst, def);
});
var $ZodULID = /*@__PURE__*/ $constructor("$ZodULID", (inst, def) => {
	def.pattern ?? (def.pattern = ulid);
	$ZodStringFormat.init(inst, def);
});
var $ZodXID = /*@__PURE__*/ $constructor("$ZodXID", (inst, def) => {
	def.pattern ?? (def.pattern = xid);
	$ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /*@__PURE__*/ $constructor("$ZodKSUID", (inst, def) => {
	def.pattern ?? (def.pattern = ksuid);
	$ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /*@__PURE__*/ $constructor("$ZodISODateTime", (inst, def) => {
	def.pattern ?? (def.pattern = datetime(def));
	$ZodStringFormat.init(inst, def);
});
var $ZodISODate = /*@__PURE__*/ $constructor("$ZodISODate", (inst, def) => {
	def.pattern ?? (def.pattern = date$1);
	$ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /*@__PURE__*/ $constructor("$ZodISOTime", (inst, def) => {
	def.pattern ?? (def.pattern = time(def));
	$ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /*@__PURE__*/ $constructor("$ZodISODuration", (inst, def) => {
	def.pattern ?? (def.pattern = duration);
	$ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /*@__PURE__*/ $constructor("$ZodIPv4", (inst, def) => {
	def.pattern ?? (def.pattern = ipv4);
	$ZodStringFormat.init(inst, def);
});
/** An IPv6 address is written with hex digits, colons and dots, and nothing else. The guard is what makes the check below an IPv6 check: `new URL("http://[...]")` parses an authority, not an address, so `@` and `\` re-delimit it and `"::@1\\"` validates against the host `0.0.0.1`. The URL parser also deletes ASCII tab, LF and CR rather than failing, which is how `"::1\n"` validated as `::1`. */
var ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
function isValidIPv6(value) {
	if (!ipv6Alphabet.test(value)) return false;
	return canParseURL(`http://[${value}]`);
}
var $ZodIPv6 = /*@__PURE__*/ $constructor("$ZodIPv6", (inst, def) => {
	def.pattern ?? (def.pattern = ipv6);
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		if (!isValidIPv6(payload.value)) payload.issues.push({
			code: "invalid_format",
			format: "ipv6",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodCIDRv4 = /*@__PURE__*/ $constructor("$ZodCIDRv4", (inst, def) => {
	def.pattern ?? (def.pattern = cidrv4);
	$ZodStringFormat.init(inst, def);
});
function isValidCIDRv6(value) {
	const parts = value.split("/");
	if (parts.length !== 2) return false;
	const [address, prefix] = parts;
	if (!prefix) return false;
	const prefixNum = Number(prefix);
	if (`${prefixNum}` !== prefix) return false;
	if (prefixNum < 0 || prefixNum > 128) return false;
	return isValidIPv6(address);
}
var $ZodCIDRv6 = /*@__PURE__*/ $constructor("$ZodCIDRv6", (inst, def) => {
	def.pattern ?? (def.pattern = cidrv6);
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		if (!isValidCIDRv6(payload.value)) payload.issues.push({
			code: "invalid_format",
			format: "cidrv6",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
function isValidBase64(data) {
	if (data === "") return true;
	if (/\s/.test(data)) return false;
	if (data.length % 4 !== 0) return false;
	try {
		atob(data);
		return true;
	} catch {
		return false;
	}
}
var base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
var $ZodBase64 = /*@__PURE__*/ $constructor("$ZodBase64", (inst, def) => {
	def.pattern ?? (def.pattern = base64Charset);
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		if (isValidBase64(payload.value)) return;
		payload.issues.push({
			code: "invalid_format",
			format: "base64",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var base64urlCharset = /^[A-Za-z0-9_-]*$/;
function isValidBase64URL(data) {
	if (!base64urlCharset.test(data)) return false;
	const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
	return isValidBase64(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
}
var $ZodBase64URL = /*@__PURE__*/ $constructor("$ZodBase64URL", (inst, def) => {
	def.pattern ?? (def.pattern = base64urlCharset);
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		if (isValidBase64URL(payload.value)) return;
		payload.issues.push({
			code: "invalid_format",
			format: "base64url",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodE164 = /*@__PURE__*/ $constructor("$ZodE164", (inst, def) => {
	def.pattern ?? (def.pattern = e164);
	$ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
	try {
		const tokensParts = token.split(".");
		if (tokensParts.length !== 3) return false;
		const [header] = tokensParts;
		if (!header) return false;
		const parsedHeader = JSON.parse(atob(header));
		if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT") return false;
		if (!parsedHeader.alg) return false;
		if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm)) return false;
		return true;
	} catch {
		return false;
	}
}
var $ZodJWT = /*@__PURE__*/ $constructor("$ZodJWT", (inst, def) => {
	$ZodStringFormat.init(inst, def);
	inst._zod.check = (payload) => {
		if (isValidJWT(payload.value, def.alg)) return;
		payload.issues.push({
			code: "invalid_format",
			format: "jwt",
			input: payload.value,
			inst,
			continue: !def.abort
		});
	};
});
var $ZodNumber = /*@__PURE__*/ $constructor("$ZodNumber", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.pattern = number$1;
	inst._zod.parse = (payload, _ctx) => {
		if (def.coerce) try {
			payload.value = Number(payload.value);
		} catch (_) {}
		const input = payload.value;
		if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) return payload;
		const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : void 0 : void 0;
		payload.issues.push({
			expected: "number",
			code: "invalid_type",
			input,
			inst,
			...received ? { received } : {}
		});
		return payload;
	};
});
var $ZodNumberFormat = /*@__PURE__*/ $constructor("$ZodNumberFormat", (inst, def) => {
	$ZodCheckNumberFormat.init(inst, def);
	$ZodNumber.init(inst, def);
});
var $ZodBoolean = /*@__PURE__*/ $constructor("$ZodBoolean", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.pattern = boolean$1;
	inst._zod.parse = (payload, _ctx) => {
		if (def.coerce) try {
			payload.value = Boolean(payload.value);
		} catch (_) {}
		const input = payload.value;
		if (typeof input === "boolean") return payload;
		payload.issues.push({
			expected: "boolean",
			code: "invalid_type",
			input,
			inst
		});
		return payload;
	};
});
var $ZodUnknown = /*@__PURE__*/ $constructor("$ZodUnknown", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload) => payload;
});
var $ZodNever = /*@__PURE__*/ $constructor("$ZodNever", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, _ctx) => {
		payload.issues.push({
			expected: "never",
			code: "invalid_type",
			input: payload.value,
			inst
		});
		return payload;
	};
});
function capSize(inst, size) {
	const caps = sizeCaps(inst._zod.def.checks);
	if (!caps.length) return;
	const cap = Math.min(...caps.map((c) => c[0]));
	const parse = inst._zod.parse;
	inst._zod.parse = (payload, ctx) => {
		const n = size(payload.value);
		if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
			for (const [max, ch] of sizeCaps(inst._zod.def.checks)) if (n > max && ch._zod.def.when(payload)) {
				const start = payload.issues.length;
				ch._zod.check(payload);
				payload.issues[start].continue = false;
				attachSchema(payload.issues, start, inst);
				return payload;
			}
		}
		return parse(payload, ctx);
	};
}
var arraySize = (input) => Array.isArray(input) ? input.length : -1;
function handleArrayResult(result, final, index) {
	if (result.issues.length) final.issues.push(...prefixIssues(index, result.issues));
	final.value[index] = result.value;
}
var $ZodArray = /*@__PURE__*/ $constructor("$ZodArray", (inst, def) => {
	$ZodType.init(inst, def);
	const memo = globalConfig.memoizer;
	memo?.attach(inst);
	inst._zod.parse = (payload, ctx) => {
		const input = payload.value;
		if (!Array.isArray(input)) {
			payload.issues.push({
				expected: "array",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		payload.value = memo ? memo.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
		const proms = [];
		const abortEarly = ctx?.abortEarly;
		for (let i = 0; i < input.length; i++) {
			const item = input[i];
			const result = def.element._zod.run({
				value: item,
				issues: []
			}, ctx);
			if (result instanceof Promise) proms.push(result.then((result) => handleArrayResult(result, payload, i)));
			else {
				handleArrayResult(result, payload, i);
				if (abortEarly && result.issues.length !== 0 && aborted(result)) break;
			}
		}
		if (proms.length) return Promise.all(proms).then(() => payload);
		return payload;
	};
	capSize(inst, arraySize);
});
function handlePropertyResult(result, final, key, input, optin, optout) {
	const isPresent = key in input;
	const isOptionalOut = optout === "optional";
	if (!isPresent && isOptionalOut && optin === "optional") return;
	if (result.issues.length) {
		if (optin !== void 0 && isOptionalOut && !isPresent) return;
		final.issues.push(...prefixIssues(key, result.issues));
	}
	if (!isPresent && optin === void 0) {
		if (!result.issues.length) final.issues.push({
			code: "invalid_type",
			expected: "nonoptional",
			input: void 0,
			path: [key]
		});
		return;
	}
	if (result.value === void 0) {
		if (isPresent || optin === "defaulted" && !isOptionalOut) final.value[key] = void 0;
	} else final.value[key] = result.value;
}
var NO_SYMBOL_KEYS = [];
function normalizeDef(def) {
	const keys = Object.keys(def.shape);
	const ownSymbols = Object.getOwnPropertySymbols(def.shape);
	const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
	const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
	for (const k of allKeys) if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
	const okeys = optionalKeys(def.shape);
	return {
		...def,
		allKeys,
		symbolKeys,
		keySet: new Set(keys),
		numKeys: keys.length,
		optionalKeys: new Set(okeys)
	};
}
function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
	const unrecognized = [];
	const keySet = def.keySet;
	const _catchall = def.catchall._zod;
	const t = _catchall.def.type;
	const optin = _catchall.optin;
	const optout = _catchall.optout;
	let seen = 0;
	for (const key in input) {
		if (abortEarly && payload.issues.length !== seen) {
			if (aborted(payload, seen)) break;
			seen = payload.issues.length;
		}
		if (keySet.has(key)) continue;
		if (key === "__proto__") {
			if (t === "never") unrecognized.push(key);
			continue;
		}
		if (t === "never") {
			unrecognized.push(key);
			continue;
		}
		const r = _catchall.run({
			value: input[key],
			issues: []
		}, ctx);
		if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
		else handlePropertyResult(r, payload, key, input, optin, optout);
	}
	if (unrecognized.length) payload.issues.push({
		code: "unrecognized_keys",
		keys: unrecognized,
		input,
		inst,
		continue: true
	});
	if (!proms.length) return payload;
	return Promise.all(proms).then(() => {
		return payload;
	});
}
var $ZodObject = /*@__PURE__*/ $constructor("$ZodObject", (inst, def) => {
	$ZodType.init(inst, def);
	const desc = Object.getOwnPropertyDescriptor(def, "shape");
	const sh = desc?.get ? desc.get.raw : def.shape ?? {};
	if (sh) {
		const get = () => {
			const newSh = { ...sh };
			Object.defineProperty(def, "shape", { value: newSh });
			get.raw = newSh;
			return newSh;
		};
		get.raw = sh;
		Object.defineProperty(def, "shape", { get });
	}
	const _normalized = cached(() => normalizeDef(def));
	defineLazyInternal(inst, "propValues", (zod) => {
		const shape = zod.def.shape;
		const propValues = {};
		for (const key in shape) {
			const field = shape[key]._zod;
			if (field.values) {
				if (!Object.prototype.hasOwnProperty.call(propValues, key)) assignProp(propValues, key, /* @__PURE__ */ new Set());
				for (const v of field.values) propValues[key].add(v);
				if (field.optin !== void 0) propValues[key].add(void 0);
			}
		}
		return propValues;
	});
	const isObject$1 = isObject;
	const catchall = def.catchall;
	let value;
	const memo = globalConfig.memoizer;
	memo?.attach(inst);
	inst._zod.parse = (payload, ctx) => {
		value ?? (value = _normalized.value);
		const input = payload.value;
		if (!isObject$1(input)) {
			payload.issues.push({
				expected: "object",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
		const proms = [];
		const shape = value.shape;
		const abortEarly = ctx?.abortEarly;
		let seen = payload.issues.length;
		for (const key of value.allKeys) {
			if (abortEarly && payload.issues.length !== seen) {
				if (aborted(payload, seen)) break;
				seen = payload.issues.length;
			}
			if (key === "__proto__") continue;
			const el = shape[key];
			const optin = el._zod.optin;
			const optout = el._zod.optout;
			const r = el._zod.run({
				value: input[key],
				issues: []
			}, ctx);
			if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
			else handlePropertyResult(r, payload, key, input, optin, optout);
		}
		if (!catchall) return proms.length ? Promise.all(proms).then(() => payload) : payload;
		return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
	};
});
var $ZodObjectJIT = /*@__PURE__*/ $constructor("$ZodObjectJIT", (inst, def) => {
	$ZodObject.init(inst, def);
	const superParse = inst._zod.parse;
	const _normalized = cached(() => normalizeDef(def));
	const memo = globalConfig.memoizer;
	const generateFastpass = (shape) => {
		const normalized = _normalized.value;
		const syms = normalized.symbolKeys;
		const doc = new Doc(["payload", "ctx"], {
			shape,
			inst,
			memo,
			syms
		});
		const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
		const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
		doc.write(`const input = payload.value;`);
		const ids = Object.create(null);
		let counter = 0;
		for (const key of normalized.allKeys) ids[key] = `key_${counter++}`;
		doc.write(memo ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
		for (const key of normalized.allKeys) {
			if (key === "__proto__") continue;
			const id = ids[key];
			const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
			const isPresent = `${k} in input`;
			const schema = shape[key];
			const optin = schema?._zod?.optin;
			const isOptionalIn = optin !== void 0;
			const isOptionalOut = schema?._zod?.optout === "optional";
			doc.write(`const ${id} = ${parseStr(k)};`);
			if (isOptionalIn && isOptionalOut) {
				const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
				doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
			} else if (!isOptionalIn) doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
			else {
				doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
				if (optin === "defaulted") doc.write(`newResult[${k}] = ${id}.value;`);
				else doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
			}
		}
		doc.write(`payload.value = newResult;`);
		doc.write(`return payload;`);
		return doc.compile();
	};
	let fastpass;
	const isObject$2 = isObject;
	const jit = !globalConfig.jitless;
	const fastEnabled = jit && allowsEval.value;
	const catchall = def.catchall;
	let value;
	inst._zod.parse = (payload, ctx) => {
		value ?? (value = _normalized.value);
		const input = payload.value;
		if (!isObject$2(input)) {
			payload.issues.push({
				expected: "object",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
			if (!fastpass) fastpass = generateFastpass(def.shape);
			payload = fastpass(payload, ctx);
			if (!catchall) return payload;
			return handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true);
		}
		return superParse(payload, ctx);
	};
});
function handleUnionResults(results, final, inst, ctx) {
	for (const result of results) if (result.issues.length === 0) {
		final.value = result.value;
		return final;
	}
	const nonaborted = results.filter((r) => !aborted(r));
	if (nonaborted.length === 1) {
		final.value = nonaborted[0].value;
		return nonaborted[0];
	}
	final.issues.push({
		code: "invalid_union",
		input: final.value,
		inst,
		errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
	});
	return final;
}
var $ZodUnion = /*@__PURE__*/ $constructor("$ZodUnion", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0);
	defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
	defineLazyInternal(inst, "values", (zod) => {
		if (zod.def.options.every((o) => o._zod.values)) return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
	});
	defineLazyInternal(inst, "pattern", (zod) => {
		if (zod.def.options.every((o) => o._zod.pattern)) {
			const patterns = zod.def.options.map((o) => o._zod.pattern);
			return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
		}
	});
	const first = def.options.length === 1 ? def.options[0]._zod.run : null;
	inst._zod.parse = (payload, ctx) => {
		if (first) return first(payload, ctx);
		let async = false;
		const results = [];
		for (const option of def.options) {
			const result = option._zod.run({
				value: payload.value,
				issues: []
			}, ctx);
			if (result instanceof Promise) {
				results.push(result);
				async = true;
			} else {
				if (result.issues.length === 0) return result;
				results.push(result);
			}
		}
		if (!async) return handleUnionResults(results, payload, inst, ctx);
		return Promise.all(results).then((results) => {
			return handleUnionResults(results, payload, inst, ctx);
		});
	};
});
function discriminatorMap(def) {
	const map = /* @__PURE__ */ new Map();
	for (const option of def.options) {
		const values = option._zod.propValues?.[def.discriminator];
		if (!values || values.size === 0) throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
		for (const value of values) if (map.has(value)) {
			if (value !== void 0) throw new Error(`Duplicate discriminator value "${String(value)}"`);
			map.set(value, null);
		} else map.set(value, option);
	}
	return map;
}
var $ZodDiscriminatedUnion = /*@__PURE__*/ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
	def.inclusive = false;
	$ZodUnion.init(inst, def);
	const _super = inst._zod.parse;
	defineLazyInternal(inst, "propValues", (zod) => {
		const propValues = {};
		let undefinedCount = 0;
		for (const option of zod.def.options) {
			const pv = option._zod.propValues;
			if (!pv || Object.keys(pv).length === 0) throw new Error(`Invalid discriminated union option at index "${zod.def.options.indexOf(option)}"`);
			if (pv[zod.def.discriminator]?.has(void 0)) undefinedCount++;
			for (const [k, v] of Object.entries(pv)) {
				if (!Object.prototype.hasOwnProperty.call(propValues, k)) assignProp(propValues, k, /* @__PURE__ */ new Set());
				for (const val of v) propValues[k].add(val);
			}
		}
		if (!zod.def.unionFallback && undefinedCount > 1) propValues[zod.def.discriminator]?.delete(void 0);
		return propValues;
	});
	def.options.forEach((option, i) => {
		const propShape = rawShape(option._zod.def);
		if (propShape && !Object.prototype.hasOwnProperty.call(propShape, def.discriminator)) throw new Error(`Invalid discriminated union option at index "${i}"`);
	});
	const disc = cached(() => discriminatorMap(def));
	inst._zod.parse = (payload, ctx) => {
		const input = payload.value;
		if (!isObject(input)) {
			payload.issues.push({
				code: "invalid_type",
				expected: "object",
				input,
				inst
			});
			return payload;
		}
		const value = input?.[def.discriminator];
		const opt = disc.value.get(value);
		if (opt && (value !== void 0 || ctx.direction !== "backward")) return opt._zod.run(payload, ctx);
		if (def.unionFallback || ctx.direction === "backward") return _super(payload, ctx);
		payload.issues.push({
			code: "invalid_union",
			errors: [],
			note: "No matching discriminator",
			discriminator: def.discriminator,
			options: Array.from(disc.value.keys()).filter((value) => disc.value.get(value) !== null),
			input,
			path: [def.discriminator],
			inst
		});
		return payload;
	};
});
var $ZodIntersection = /*@__PURE__*/ $constructor("$ZodIntersection", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, ctx) => {
		const input = payload.value;
		const left = def.left._zod.run({
			value: input,
			issues: []
		}, ctx);
		const right = def.right._zod.run({
			value: input,
			issues: []
		}, ctx);
		if (left instanceof Promise || right instanceof Promise) return Promise.all([left, right]).then(([left, right]) => {
			return handleIntersectionResults(payload, left, right);
		});
		return handleIntersectionResults(payload, left, right);
	};
});
function mergeValues(a, b) {
	if (a === b) return {
		valid: true,
		data: a
	};
	if (a instanceof Date && b instanceof Date && +a === +b) return {
		valid: true,
		data: a
	};
	if (isPlainObject(a) && isPlainObject(b)) {
		const bKeys = Object.keys(b);
		const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
		const newObj = {
			...a,
			...b
		};
		if (Object.prototype.hasOwnProperty.call(newObj, "__proto__")) delete newObj.__proto__;
		for (const key of sharedKeys) {
			if (key === "__proto__") continue;
			const sharedValue = mergeValues(a[key], b[key]);
			if (!sharedValue.valid) return {
				valid: false,
				mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
			};
			newObj[key] = sharedValue.data;
		}
		return {
			valid: true,
			data: newObj
		};
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return {
			valid: false,
			mergeErrorPath: []
		};
		const newArray = [];
		for (let index = 0; index < a.length; index++) {
			const sharedValue = mergeValues(a[index], b[index]);
			if (!sharedValue.valid) return {
				valid: false,
				mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
			};
			newArray.push(sharedValue.data);
		}
		return {
			valid: true,
			data: newArray
		};
	}
	return {
		valid: false,
		mergeErrorPath: []
	};
}
function handleIntersectionResults(result, left, right) {
	const unrecKeys = /* @__PURE__ */ new Map();
	let unrecIssue;
	const keyIssues = /* @__PURE__ */ new Map();
	const collect = (iss, side) => {
		let keys;
		if (iss.code === "unrecognized_keys" && !iss.path?.length) {
			unrecIssue ?? (unrecIssue = iss);
			keys = iss.keys;
		} else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
			const k = String(iss.path[0]);
			if (!keyIssues.has(k)) keyIssues.set(k, iss);
			keys = [k];
		} else return false;
		for (const k of keys) {
			if (!unrecKeys.has(k)) unrecKeys.set(k, {});
			unrecKeys.get(k)[side] = true;
		}
		return true;
	};
	for (const iss of left.issues) if (!collect(iss, "l")) result.issues.push(iss);
	for (const iss of right.issues) if (!collect(iss, "r")) result.issues.push(iss);
	const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
	if (bothKeys.length) {
		const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
		if (aggregated.length) result.issues.push({
			...unrecIssue,
			keys: aggregated
		});
		for (const k of bothKeys) if (!aggregated.includes(k) && keyIssues.has(k)) result.issues.push(keyIssues.get(k));
	}
	const merged = mergeValues(left.value, right.value);
	if (!merged.valid) {
		if (aborted(result)) return result;
		throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
	}
	result.value = merged.data;
	return result;
}
var $ZodRecord = /*@__PURE__*/ $constructor("$ZodRecord", (inst, def) => {
	$ZodType.init(inst, def);
	const memo = globalConfig.memoizer;
	memo?.attach(inst);
	inst._zod.parse = (payload, ctx) => {
		const input = payload.value;
		if (!isPlainObject(input)) {
			payload.issues.push({
				expected: "record",
				code: "invalid_type",
				input,
				inst
			});
			return payload;
		}
		const proms = [];
		const values = def.keyType._zod.values;
		if (values && !def.partial) {
			payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
			const recordKeys = /* @__PURE__ */ new Set();
			for (const key of values) if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
				recordKeys.add(typeof key === "number" ? key.toString() : key);
				if (key === "__proto__") continue;
				const keyResult = def.keyType._zod.run({
					value: key,
					issues: []
				}, ctx);
				if (keyResult instanceof Promise) throw new Error("Async schemas not supported in object keys currently");
				if (keyResult.issues.length) {
					payload.issues.push({
						code: "invalid_key",
						origin: "record",
						issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
						input: key,
						path: [key],
						inst
					});
					continue;
				}
				const outKey = keyResult.value;
				if (outKey === "__proto__") continue;
				const result = def.valueType._zod.run({
					value: input[key],
					issues: []
				}, ctx);
				if (result instanceof Promise) proms.push(result.then((result) => {
					if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
					payload.value[outKey] = result.value;
				}));
				else {
					if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
					payload.value[outKey] = result.value;
				}
			}
			let unrecognized;
			for (const key in input) if (!recordKeys.has(key)) {
				if (def.mode === "loose") {
					if (key === "__proto__") continue;
					payload.value[key] = input[key];
				} else {
					unrecognized = unrecognized ?? [];
					unrecognized.push(key);
				}
			}
			if (unrecognized && unrecognized.length > 0) payload.issues.push({
				code: "unrecognized_keys",
				input,
				inst,
				keys: unrecognized,
				continue: true
			});
		} else {
			payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
			let unrecognized;
			for (const key of Reflect.ownKeys(input)) {
				if (key === "__proto__") continue;
				if (!Object.prototype.propertyIsEnumerable.call(input, key)) continue;
				let keyResult = def.keyType._zod.run({
					value: key,
					issues: []
				}, ctx);
				if (keyResult instanceof Promise) throw new Error("Async schemas not supported in object keys currently");
				if (typeof key === "string" && number$1.test(key) && keyResult.issues.length) {
					const retryResult = def.keyType._zod.run({
						value: Number(key),
						issues: []
					}, ctx);
					if (retryResult instanceof Promise) throw new Error("Async schemas not supported in object keys currently");
					if (retryResult.issues.length === 0) keyResult = retryResult;
				}
				if (keyResult.issues.length) {
					if (def.mode === "loose") payload.value[key] = input[key];
					else if (values) {
						unrecognized = unrecognized ?? [];
						unrecognized.push(key);
					} else payload.issues.push({
						code: "invalid_key",
						origin: "record",
						issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
						input: key,
						path: [key],
						inst
					});
					continue;
				}
				const outKey = keyResult.value;
				if (outKey === "__proto__") continue;
				const result = def.valueType._zod.run({
					value: input[key],
					issues: []
				}, ctx);
				if (result instanceof Promise) proms.push(result.then((result) => {
					if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
					payload.value[outKey] = result.value;
				}));
				else {
					if (result.issues.length) payload.issues.push(...prefixIssues(key, result.issues));
					payload.value[outKey] = result.value;
				}
			}
			if (unrecognized && unrecognized.length > 0) payload.issues.push({
				code: "unrecognized_keys",
				input,
				inst,
				keys: unrecognized,
				continue: true
			});
		}
		if (proms.length) return Promise.all(proms).then(() => payload);
		return payload;
	};
});
var $ZodEnum = /*@__PURE__*/ $constructor("$ZodEnum", (inst, def) => {
	$ZodType.init(inst, def);
	const values = getEnumValues(def.entries);
	const valuesSet = new Set(values);
	inst._zod.values = valuesSet;
	defineLazyInternal(inst, "pattern", (zod) => {
		const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
		return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
	});
	inst._zod.parse = (payload, _ctx) => {
		const input = payload.value;
		if (valuesSet.has(input)) return payload;
		payload.issues.push({
			code: "invalid_value",
			values,
			input,
			inst
		});
		return payload;
	};
});
var $ZodLiteral = /*@__PURE__*/ $constructor("$ZodLiteral", (inst, def) => {
	$ZodType.init(inst, def);
	const values = new Set(def.values);
	inst._zod.values = values;
	defineLazyInternal(inst, "pattern", (zod) => {
		const vals = zod.def.values;
		return new RegExp(vals.length ? `^(${vals.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
	});
	inst._zod.parse = (payload, _ctx) => {
		const input = payload.value;
		if (values.has(input)) return payload;
		payload.issues.push({
			code: "invalid_value",
			values: def.values,
			input,
			inst
		});
		return payload;
	};
});
var $ZodTransform = /*@__PURE__*/ $constructor("$ZodTransform", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "optional";
	globalConfig.memoizer?.guard(inst);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
		const _out = def.transform(payload.value, payload);
		if (ctx.async) return (_out instanceof Promise ? _out : Promise.resolve(_out)).then((output) => {
			payload.value = output;
			return payload;
		});
		if (_out instanceof Promise) throw new $ZodAsyncError();
		payload.value = _out;
		return payload;
	};
});
function handleOptionalResult(payload, result) {
	payload.value = result.issues.length ? void 0 : result.value;
	return payload;
}
var $ZodOptional = /*@__PURE__*/ $constructor("$ZodOptional", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
	inst._zod.optout = "optional";
	defineLazyInternal(inst, "values", (zod) => {
		const values = zod.def.innerType._zod.values;
		return values ? /* @__PURE__ */ new Set([...values, void 0]) : void 0;
	});
	defineLazyInternal(inst, "pattern", (zod) => {
		const pattern = zod.def.innerType._zod.pattern;
		return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
	});
	inst._zod.parse = (payload, ctx) => {
		if (payload.value === void 0) {
			if (def.innerType._zod.optin !== "defaulted") return payload;
			const result = def.innerType._zod.run({
				value: payload.value,
				issues: []
			}, ctx);
			if (result instanceof Promise) return result.then((result) => handleOptionalResult(payload, result));
			return handleOptionalResult(payload, result);
		}
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodExactOptional = /*@__PURE__*/ $constructor("$ZodExactOptional", (inst, def) => {
	$ZodOptional.init(inst, def);
	defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
	defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
	inst._zod.parse = (payload, ctx) => {
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodNullable = /*@__PURE__*/ $constructor("$ZodNullable", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
	defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
	defineLazyInternal(inst, "pattern", (zod) => {
		const pattern = zod.def.innerType._zod.pattern;
		return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
	});
	defineLazyInternal(inst, "values", (zod) => {
		return zod.def.innerType._zod.values ? /* @__PURE__ */ new Set([...zod.def.innerType._zod.values, null]) : void 0;
	});
	inst._zod.parse = (payload, ctx) => {
		if (payload.value === null) return payload;
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodDefault = /*@__PURE__*/ $constructor("$ZodDefault", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "defaulted";
	defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		if (payload.value === void 0) {
			payload.value = def.defaultValue;
			/**
			* $ZodDefault returns the default value immediately in forward direction.
			* It doesn't pass the default value into the validator ("prefault"). There's no reason to pass the default value through validation. The validity of the default is enforced by TypeScript statically. Otherwise, it's the responsibility of the user to ensure the default is valid. In the case of pipes with divergent in/out types, you can specify the default on the `in` schema of your ZodPipe to set a "prefault" for the pipe.   */
			return payload;
		}
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then((result) => handleDefaultResult(result, def));
		return handleDefaultResult(result, def);
	};
});
function handleDefaultResult(payload, def) {
	if (payload.value === void 0) payload.value = def.defaultValue;
	return payload;
}
var $ZodPrefault = /*@__PURE__*/ $constructor("$ZodPrefault", (inst, def) => {
	$ZodType.init(inst, def);
	inst._zod.optin = "defaulted";
	defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		if (payload.value === void 0) payload.value = def.defaultValue;
		return def.innerType._zod.run(payload, ctx);
	};
});
var $ZodNonOptional = /*@__PURE__*/ $constructor("$ZodNonOptional", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "values", (zod) => {
		const v = zod.def.innerType._zod.values;
		return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
	});
	inst._zod.parse = (payload, ctx) => {
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then((result) => handleNonOptionalResult(result, inst));
		return handleNonOptionalResult(result, inst);
	};
});
function handleNonOptionalResult(payload, inst) {
	if (!payload.issues.length && payload.value === void 0) payload.issues.push({
		code: "invalid_type",
		expected: "nonoptional",
		input: payload.value,
		inst
	});
	return payload;
}
function handleCatchResult(payload, result, def, ctx) {
	if (!result.issues.length) {
		payload.value = result.value;
		if (result.memo) payload.memo = true;
		return payload;
	}
	payload.value = def.catchValue({
		...result,
		value: payload.value,
		error: { issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config())) },
		input: payload.value
	});
	return payload;
}
var $ZodCatch = /*@__PURE__*/ $constructor("$ZodCatch", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
	defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
	defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		const result = def.innerType._zod.run({
			value: payload.value,
			issues: []
		}, ctx);
		if (result instanceof Promise) return result.then((result) => handleCatchResult(payload, result, def, ctx));
		return handleCatchResult(payload, result, def, ctx);
	};
});
var $ZodPipe = /*@__PURE__*/ $constructor("$ZodPipe", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
	defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
	defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
	defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") {
			const right = def.out._zod.run(payload, ctx);
			if (right instanceof Promise) return right.then((right) => handlePipeResult(right, def.in, ctx));
			return handlePipeResult(right, def.in, ctx);
		}
		const left = def.in._zod.run(payload, ctx);
		if (left instanceof Promise) return left.then((left) => handlePipeResult(left, def.out, ctx));
		return handlePipeResult(left, def.out, ctx);
	};
});
function handlePipeResult(left, next, ctx) {
	if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
		left.aborted = true;
		return left;
	}
	return next._zod.run({
		value: left.value,
		issues: left.issues
	}, ctx);
}
var $ZodReadonly = /*@__PURE__*/ $constructor("$ZodReadonly", (inst, def) => {
	$ZodType.init(inst, def);
	defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
	defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
	defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
	defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
	inst._zod.parse = (payload, ctx) => {
		if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
		const result = def.innerType._zod.run(payload, ctx);
		if (result instanceof Promise) return result.then(handleReadonlyResult);
		return handleReadonlyResult(result);
	};
});
function handleReadonlyResult(payload) {
	if (!payload.memo) payload.value = Object.freeze(payload.value);
	return payload;
}
var $ZodCustom = /*@__PURE__*/ $constructor("$ZodCustom", (inst, def) => {
	$ZodCheck.init(inst, def);
	$ZodType.init(inst, def);
	inst._zod.parse = (payload, _) => {
		return payload;
	};
	inst._zod.check = (payload) => {
		const input = payload.value;
		const r = def.fn(input);
		if (r instanceof Promise) return r.then((r) => handleRefineResult(r, payload, input, inst));
		handleRefineResult(r, payload, input, inst);
	};
});
function handleRefineResult(result, payload, input, inst) {
	if (!result) {
		const _iss = {
			code: "custom",
			input,
			inst,
			path: [...inst._zod.def.path ?? []],
			continue: !inst._zod.def.abort
		};
		if (inst._zod.def.params) _iss.params = inst._zod.def.params;
		payload.issues.push(issue(_iss));
	}
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/memoizer.js
var $ZodCyclicError = class extends Error {
	constructor() {
		super(`Cannot parse a reference cycle that closes through a transform`);
		this.name = "ZodCyclicError";
	}
};
/** Keyed off the context object every schema in one parse call already shares. */
var STATE = "~memo";
var NO_ISSUES = [];
function isRef(value) {
	return value !== null && typeof value === "object";
}
function cloneIssues(issues) {
	return issues.map((iss) => iss.path ? {
		...iss,
		path: iss.path.slice()
	} : { ...iss });
}
var recursive = /*@__PURE__*/ new WeakMap();
/** What the walk established, in order of certainty: ordered so the strongest answer among children wins. */
var NONE = 0;
var ASSUMED = 1;
var PROVEN = 2;
/** Whether this schema's subtree contains a cycle, so one parse can re-enter it. */
function isRecursive(inst, stack, resolve) {
	const cached = recursive.get(inst);
	if (cached !== void 0) return cached ? PROVEN : NONE;
	if (stack.has(inst)) return PROVEN;
	stack.add(inst);
	let result = NONE;
	const check = (child) => {
		if (result !== PROVEN && child?._zod) {
			const answer = isRecursive(child, stack, resolve);
			if (answer > result) result = answer;
		}
	};
	const shape = (sh, spread) => {
		let answer = NONE;
		for (const key of Reflect.ownKeys(sh)) {
			const desc = Object.getOwnPropertyDescriptor(sh, key);
			if (spread && !desc.enumerable) continue;
			const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack, resolve) : NONE;
			if (child > answer) answer = child;
		}
		return answer;
	};
	const merge = (answer) => {
		if (answer > result) result = answer;
	};
	const def = inst._zod.def;
	switch (def.type) {
		case "object": {
			const raw = rawShape(def);
			merge(raw ? shape(raw, true) : ASSUMED);
			check(def.catchall);
			break;
		}
		case "array":
			check(def.element);
			break;
		case "tuple":
			for (const el of def.items) check(el);
			check(def.rest);
			break;
		case "record":
		case "map":
			check(def.keyType);
			check(def.valueType);
			break;
		case "set":
			check(def.valueType);
			break;
		case "union":
			for (const el of def.options) check(el);
			break;
		case "intersection":
			check(def.left);
			check(def.right);
			break;
		case "optional":
		case "nullable":
		case "default":
		case "prefault":
		case "catch":
		case "readonly":
		case "nonoptional":
		case "promise":
		case "success":
			check(def.innerType);
			break;
		case "pipe":
			check(def.in);
			check(def.out);
			break;
		case "function":
			check(def.input);
			check(def.output);
			break;
		case "lazy": {
			const inner = def._cachedInner ?? (resolve ? inst._zod.innerType : void 0);
			merge(inner ? isRecursive(inner, stack, false) : ASSUMED);
			break;
		}
		case "template_literal":
		case "string":
		case "number":
		case "int":
		case "boolean":
		case "bigint":
		case "symbol":
		case "undefined":
		case "null":
		case "void":
		case "never":
		case "any":
		case "unknown":
		case "date":
		case "nan":
		case "enum":
		case "literal":
		case "file":
		case "transform":
		case "custom": break;
		default: for (const key in def) {
			const desc = Object.getOwnPropertyDescriptor(def, key);
			if (!desc || desc.get) continue;
			const value = desc.value;
			if (!value || typeof value !== "object") continue;
			if (value._zod) check(value);
			else if (Array.isArray(value)) for (const el of value) check(el);
		}
	}
	stack.delete(inst);
	return settle(inst, result);
}
/** An assumed answer must not outlive the resolution that settles it, so only a certain one is cached. */
function settle(inst, answer) {
	if (answer !== ASSUMED) recursive.set(inst, answer === PROVEN);
	return answer;
}
function bucketFor(state, inst) {
	let bucket = state.buckets.get(inst);
	if (!bucket) {
		bucket = /* @__PURE__ */ new WeakMap();
		state.buckets.set(inst, bucket);
	}
	return bucket;
}
var handoff;
var open = [];
var memo = {
	alloc(_inst, payload, empty) {
		const bucket = handoff;
		if (!bucket) return empty;
		handoff = void 0;
		const entry = {
			value: empty,
			issues: null
		};
		bucket.set(payload.value, entry);
		open.push(entry);
		return empty;
	},
	guard(inst) {
		var _a;
		(_a = inst._zod).deferred ?? (_a.deferred = []);
		inst._zod.deferred.push(() => {
			const base = inst._zod.parse;
			const wrapped = (payload, ctx) => {
				if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value)) throw new $ZodCyclicError();
				return base(payload, ctx);
			};
			inst._zod.parse = wrapped;
			if (inst._zod.run === base) inst._zod.run = wrapped;
		});
	},
	attach(inst) {
		var _a;
		let isRecursiveInst;
		let rechecked = false;
		let lastCtx;
		let lastBucket;
		(_a = inst._zod).deferred ?? (_a.deferred = []);
		inst._zod.deferred.push(() => {
			const base = inst._zod.parse;
			const wrapped = (payload, ctx) => {
				if (isRecursiveInst === void 0) {
					const walked = isRecursive(inst, /* @__PURE__ */ new Set(), false);
					if (walked === NONE) {
						inst._zod.parse = base;
						if (inst._zod.run === wrapped) inst._zod.run = base;
						return base(payload, ctx);
					}
					if (walked === PROVEN || rechecked) isRecursiveInst = true;
					else rechecked = true;
				}
				const input = payload.value;
				if (!isRef(input)) return base(payload, ctx);
				let state = ctx[STATE];
				if (!state) {
					state = {
						buckets: /* @__PURE__ */ new WeakMap(),
						backEdges: void 0
					};
					ctx[STATE] = state;
				}
				let bucket;
				if (lastCtx === ctx) bucket = lastBucket;
				else {
					bucket = bucketFor(state, inst);
					lastCtx = ctx;
					lastBucket = bucket;
				}
				const hit = bucket.get(input);
				if (hit) {
					payload.value = hit.value;
					if (hit.issues) {
						if (hit.issues.length) payload.issues.push(...cloneIssues(hit.issues));
					} else {
						payload.memo = true;
						state.backEdges ?? (state.backEdges = /* @__PURE__ */ new WeakSet());
						state.backEdges.add(hit.value);
					}
					return payload;
				}
				handoff = bucket;
				const depth = open.length;
				const result = base(payload, ctx);
				handoff = void 0;
				const entry = open.length > depth ? open.pop() : void 0;
				if (result instanceof Promise) return result.then((r) => {
					if (entry) entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
					return r;
				});
				if (entry) entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
				return result;
			};
			inst._zod.parse = wrapped;
			if (inst._zod.run === base) inst._zod.run = wrapped;
		});
	}
};
/** The memoizer that gives containers cycle support. `zod` installs it by default; `zod/mini` opts in with `config({ memoizer: memoizer() })`. */
function memoizer() {
	return memo;
}
/** Whether this value is a node a back-edge resolved to before it finished. */
function isBackEdge(ctx, value) {
	const backEdges = ctx[STATE]?.backEdges;
	return backEdges !== void 0 && isRef(value) && backEdges.has(value);
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/locales/en.js
var error = () => {
	const Sizable = {
		string: {
			unit: "characters",
			verb: "to have"
		},
		file: {
			unit: "bytes",
			verb: "to have"
		},
		array: {
			unit: "items",
			verb: "to have"
		},
		set: {
			unit: "items",
			verb: "to have"
		},
		map: {
			unit: "entries",
			verb: "to have"
		}
	};
	function getSizing(origin) {
		return Sizable[origin] ?? null;
	}
	const FormatDictionary = {
		regex: "input",
		email: "email address",
		url: "URL",
		emoji: "emoji",
		uuid: "UUID",
		uuidv4: "UUIDv4",
		uuidv6: "UUIDv6",
		nanoid: "nanoid",
		guid: "GUID",
		cuid: "cuid",
		cuid2: "cuid2",
		ulid: "ULID",
		xid: "XID",
		ksuid: "KSUID",
		datetime: "ISO datetime",
		date: "ISO date",
		time: "ISO time",
		duration: "ISO duration",
		ipv4: "IPv4 address",
		ipv6: "IPv6 address",
		mac: "MAC address",
		cidrv4: "IPv4 range",
		cidrv6: "IPv6 range",
		base64: "base64-encoded string",
		base64url: "base64url-encoded string",
		json_string: "JSON string",
		e164: "E.164 number",
		currency_code: "currency code",
		credit_card: "credit card number",
		iban: "IBAN",
		jwt: "JWT",
		template_literal: "input"
	};
	const TypeDictionary = { nan: "NaN" };
	function getTypeName(type, input) {
		if (type === "number" && typeof input === "number" && !Number.isFinite(input)) return String(input);
		return TypeDictionary[type] ?? type;
	}
	return (issue) => {
		switch (issue.code) {
			case "invalid_type": return `Invalid input: expected ${getTypeName(issue.expected)}, received ${getTypeName(parsedType(issue.input), issue.input)}`;
			case "invalid_value":
				if (issue.values.length === 1) return `Invalid input: expected ${stringifyPrimitive(issue.values[0])}`;
				return `Invalid option: expected one of ${joinValues(issue.values, "|")}`;
			case "too_big": {
				const adj = issue.exact ? "exactly " : issue.inclusive ? "<=" : "<";
				const sizing = getSizing(issue.origin);
				if (sizing) return `Too big: expected ${issue.origin ?? "value"} to have ${adj}${issue.maximum.toString()} ${sizing.unit ?? "elements"}`;
				return `Too big: expected ${issue.origin ?? "value"} to be ${adj}${issue.maximum.toString()}`;
			}
			case "too_small": {
				const adj = issue.exact ? "exactly " : issue.inclusive ? ">=" : ">";
				const sizing = getSizing(issue.origin);
				if (sizing) return `Too small: expected ${issue.origin} to have ${adj}${issue.minimum.toString()} ${sizing.unit}`;
				return `Too small: expected ${issue.origin} to be ${adj}${issue.minimum.toString()}`;
			}
			case "invalid_format": {
				const _issue = issue;
				if (_issue.format === "starts_with") return `Invalid string: must start with "${_issue.prefix}"`;
				if (_issue.format === "ends_with") return `Invalid string: must end with "${_issue.suffix}"`;
				if (_issue.format === "includes") return `Invalid string: must include "${_issue.includes}"`;
				if (_issue.format === "regex") return `Invalid string: must match pattern ${_issue.pattern}`;
				return `Invalid ${FormatDictionary[_issue.format] ?? issue.format}`;
			}
			case "not_multiple_of": return `Invalid number: must be a multiple of ${issue.divisor}`;
			case "unrecognized_keys": return `Unrecognized key${issue.keys.length > 1 ? "s" : ""}: ${joinValues(issue.keys, ", ")}`;
			case "invalid_key": return `Invalid key in ${issue.origin}`;
			case "invalid_union":
				if (issue.options && Array.isArray(issue.options) && issue.options.length > 0) return `Invalid discriminator value. Expected ${issue.options.map((o) => `'${o}'`).join(" | ")}`;
				if (issue.inclusive === false) return "Invalid input: more than one option matched";
				return "Invalid input";
			case "invalid_element": return `Invalid value in ${issue.origin}`;
			default: return `Invalid input`;
		}
	};
};
function en_default() {
	return { localeError: error() };
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/registries.js
var _a;
var $ZodRegistry = class {
	constructor() {
		this._map = /* @__PURE__ */ new WeakMap();
		this._idmap = /* @__PURE__ */ new Map();
	}
	add(schema, ..._meta) {
		const meta = _meta[0];
		this._map.set(schema, meta);
		if (meta && typeof meta === "object" && "id" in meta) this._idmap.set(meta.id, schema);
		return this;
	}
	clear() {
		this._map = /* @__PURE__ */ new WeakMap();
		this._idmap = /* @__PURE__ */ new Map();
		return this;
	}
	remove(schema) {
		const meta = this._map.get(schema);
		if (meta && typeof meta === "object" && "id" in meta) this._idmap.delete(meta.id);
		this._map.delete(schema);
		return this;
	}
	get(schema) {
		const p = schema._zod.parent;
		if (p) {
			const pm = { ...this.get(p) ?? {} };
			delete pm.id;
			const f = {
				...pm,
				...this._map.get(schema)
			};
			return Object.keys(f).length ? f : void 0;
		}
		return this._map.get(schema);
	}
	has(schema) {
		return this._map.has(schema);
	}
};
function registry() {
	return new $ZodRegistry();
}
(_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/api.js
function snapshotChecks(def) {
	if (def.checks) def.checks = [...def.checks];
	return def;
}
// @__NO_SIDE_EFFECTS__
function _string(Class, params) {
	return new Class(snapshotChecks({
		type: "string",
		...normalizeParams(params)
	}));
}
// @__NO_SIDE_EFFECTS__
function _email(Class, params) {
	return new Class({
		type: "string",
		format: "email",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _guid(Class, params) {
	return new Class({
		type: "string",
		format: "guid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuid(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuidv4(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		version: "v4",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuidv6(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		version: "v6",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uuidv7(Class, params) {
	return new Class({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: false,
		version: "v7",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _url(Class, params) {
	return new Class({
		type: "string",
		format: "url",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _emoji(Class, params) {
	return new Class({
		type: "string",
		format: "emoji",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _nanoid(Class, params) {
	return new Class({
		type: "string",
		format: "nanoid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link _cuid2} instead.
* See https://github.com/paralleldrive/cuid.
*/
// @__NO_SIDE_EFFECTS__
function _cuid(Class, params) {
	return new Class({
		type: "string",
		format: "cuid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _cuid2(Class, params) {
	return new Class({
		type: "string",
		format: "cuid2",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ulid(Class, params) {
	return new Class({
		type: "string",
		format: "ulid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _xid(Class, params) {
	return new Class({
		type: "string",
		format: "xid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ksuid(Class, params) {
	return new Class({
		type: "string",
		format: "ksuid",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ipv4(Class, params) {
	return new Class({
		type: "string",
		format: "ipv4",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _ipv6(Class, params) {
	return new Class({
		type: "string",
		format: "ipv6",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _cidrv4(Class, params) {
	return new Class({
		type: "string",
		format: "cidrv4",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _cidrv6(Class, params) {
	return new Class({
		type: "string",
		format: "cidrv6",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _base64(Class, params) {
	return new Class({
		type: "string",
		format: "base64",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _base64url(Class, params) {
	return new Class({
		type: "string",
		format: "base64url",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _e164(Class, params) {
	return new Class({
		type: "string",
		format: "e164",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _jwt(Class, params) {
	return new Class({
		type: "string",
		format: "jwt",
		check: "string_format",
		abort: false,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoDateTime(Class, params) {
	return new Class({
		type: "string",
		format: "datetime",
		check: "string_format",
		offset: false,
		local: false,
		precision: null,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoDate(Class, params) {
	return new Class({
		type: "string",
		format: "date",
		check: "string_format",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoTime(Class, params) {
	return new Class({
		type: "string",
		format: "time",
		check: "string_format",
		precision: null,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _isoDuration(Class, params) {
	return new Class({
		type: "string",
		format: "duration",
		check: "string_format",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _number(Class, params) {
	return new Class(snapshotChecks({
		type: "number",
		checks: [],
		...normalizeParams(params)
	}));
}
// @__NO_SIDE_EFFECTS__
function _int(Class, params) {
	return new Class({
		type: "number",
		check: "number_format",
		abort: false,
		format: "safeint",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _boolean(Class, params) {
	return new Class({
		type: "boolean",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _unknown(Class) {
	return new Class({ type: "unknown" });
}
// @__NO_SIDE_EFFECTS__
function _never(Class, params) {
	return new Class({
		type: "never",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _lt(value, params) {
	return new $ZodCheckLessThan({
		check: "less_than",
		...normalizeParams(params),
		value,
		inclusive: false
	});
}
// @__NO_SIDE_EFFECTS__
function _lte(value, params) {
	return new $ZodCheckLessThan({
		check: "less_than",
		...normalizeParams(params),
		value,
		inclusive: true
	});
}
// @__NO_SIDE_EFFECTS__
function _gt(value, params) {
	return new $ZodCheckGreaterThan({
		check: "greater_than",
		...normalizeParams(params),
		value,
		inclusive: false
	});
}
// @__NO_SIDE_EFFECTS__
function _gte(value, params) {
	return new $ZodCheckGreaterThan({
		check: "greater_than",
		...normalizeParams(params),
		value,
		inclusive: true
	});
}
// @__NO_SIDE_EFFECTS__
function _multipleOf(value, params) {
	return new $ZodCheckMultipleOf({
		check: "multiple_of",
		...normalizeParams(params),
		value
	});
}
// @__NO_SIDE_EFFECTS__
function _maxLength(maximum, params) {
	return new $ZodCheckMaxLength({
		check: "max_length",
		...normalizeParams(params),
		maximum
	});
}
// @__NO_SIDE_EFFECTS__
function _minLength(minimum, params) {
	return new $ZodCheckMinLength({
		check: "min_length",
		...normalizeParams(params),
		minimum
	});
}
// @__NO_SIDE_EFFECTS__
function _length(length, params) {
	return new $ZodCheckLengthEquals({
		check: "length_equals",
		...normalizeParams(params),
		length
	});
}
// @__NO_SIDE_EFFECTS__
function _regex(pattern, params) {
	return new $ZodCheckRegex({
		check: "string_format",
		format: "regex",
		...normalizeParams(params),
		pattern
	});
}
// @__NO_SIDE_EFFECTS__
function _lowercase(params) {
	return new $ZodCheckLowerCase({
		check: "string_format",
		format: "lowercase",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _uppercase(params) {
	return new $ZodCheckUpperCase({
		check: "string_format",
		format: "uppercase",
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _includes(includes, params) {
	return new $ZodCheckIncludes({
		check: "string_format",
		format: "includes",
		...normalizeParams(params),
		includes
	});
}
// @__NO_SIDE_EFFECTS__
function _startsWith(prefix, params) {
	return new $ZodCheckStartsWith({
		check: "string_format",
		format: "starts_with",
		...normalizeParams(params),
		prefix
	});
}
// @__NO_SIDE_EFFECTS__
function _endsWith(suffix, params) {
	return new $ZodCheckEndsWith({
		check: "string_format",
		format: "ends_with",
		...normalizeParams(params),
		suffix
	});
}
// @__NO_SIDE_EFFECTS__
function _overwrite(tx) {
	return new $ZodCheckOverwrite({
		check: "overwrite",
		tx
	});
}
// @__NO_SIDE_EFFECTS__
function _normalize(form) {
	return /* @__PURE__ */ _overwrite((input) => input.normalize(form));
}
// @__NO_SIDE_EFFECTS__
function _trim() {
	return /* @__PURE__ */ _overwrite((input) => input.trim());
}
// @__NO_SIDE_EFFECTS__
function _toLowerCase() {
	return /* @__PURE__ */ _overwrite((input) => input.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function _toUpperCase() {
	return /* @__PURE__ */ _overwrite((input) => input.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function _slugify() {
	return /* @__PURE__ */ _overwrite((input) => slugify(input));
}
// @__NO_SIDE_EFFECTS__
function _array(Class, element, params) {
	return new Class({
		type: "array",
		element,
		...normalizeParams(params)
	});
}
// @__NO_SIDE_EFFECTS__
function _refine(Class, fn, _params) {
	return new Class({
		type: "custom",
		check: "custom",
		fn,
		...normalizeParams(_params)
	});
}
// @__NO_SIDE_EFFECTS__
function _superRefine(fn, params) {
	const ch = /* @__PURE__ */ _check((payload) => {
		payload.addIssue = (issue$2) => {
			if (typeof issue$2 === "string") payload.issues.push(issue(issue$2, payload.value, ch._zod.def));
			else {
				const _issue = issue$2;
				if (_issue.fatal) _issue.continue = false;
				_issue.code ?? (_issue.code = "custom");
				if (!("input" in _issue)) _issue.input = payload.value;
				_issue.inst ?? (_issue.inst = ch);
				_issue.continue ?? (_issue.continue = !ch._zod.def.abort);
				payload.issues.push(issue(_issue));
			}
		};
		return fn(payload.value, payload);
	}, params);
	return ch;
}
// @__NO_SIDE_EFFECTS__
function _check(fn, params) {
	const ch = new $ZodCheck({
		check: "custom",
		...normalizeParams(params)
	});
	ch._zod.check = fn;
	return ch;
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/to-json-schema.js
function assignProps(target, ...sources) {
	for (const source of sources) for (const key of Reflect.ownKeys(source)) if (Object.prototype.propertyIsEnumerable.call(source, key)) assignProp(target, key, source[key]);
	return target;
}
function initializeContext(params) {
	let target = params?.target ?? "draft-2020-12";
	if (target === "draft-4") target = "draft-04";
	if (target === "draft-7") target = "draft-07";
	return {
		processors: params.processors ?? {},
		metadataRegistry: params?.metadata ?? globalRegistry,
		target,
		unrepresentable: params?.unrepresentable ?? "throw",
		override: params?.override ?? (() => {}),
		io: params?.io ?? "output",
		counter: 0,
		seen: /* @__PURE__ */ new Map(),
		sharedDefsExtractedFor: void 0,
		sharedEmitDoneFor: void 0,
		cycles: params?.cycles ?? "ref",
		reused: params?.reused ?? "inline",
		intersections: [],
		deferred: [],
		external: params?.external ?? void 0
	};
}
/**
* Applies the `unrepresentable` setting at a site that has no JSON Schema equivalent. Throws
* `message` unless the setting (or the handler's return value) says otherwise. Returns `true` if a
* custom JSON Schema was written into `json`, in which case the caller must not write its own.
*/
function handleUnrepresentable(schema, ctx, json, params, message) {
	const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({
		zodSchema: schema,
		path: params.path,
		message
	}) : ctx.unrepresentable;
	if (result === "any") return false;
	if (result === void 0 || result === "throw") throw new Error(message);
	Object.assign(json, result);
	return true;
}
function processSchema(schema, ctx, _params = {
	path: [],
	schemaPath: []
}) {
	var _a;
	const def = schema._zod.def;
	const seen = ctx.seen.get(schema);
	if (seen) {
		seen.count++;
		if (_params.schemaPath.includes(schema)) seen.cycle = _params.path;
		return seen.schema;
	}
	const result = {
		schema: {},
		count: 1,
		cycle: void 0,
		path: _params.path
	};
	ctx.seen.set(schema, result);
	ctx.sharedDefsExtractedFor = void 0;
	ctx.sharedEmitDoneFor = void 0;
	const overrideSchema = schema._zod.toJSONSchema?.();
	if (overrideSchema) result.schema = overrideSchema;
	else {
		const params = {
			..._params,
			schemaPath: [..._params.schemaPath, schema],
			path: _params.path
		};
		if (schema._zod.processJSONSchema) schema._zod.processJSONSchema(ctx, result.schema, params);
		else {
			const _json = result.schema;
			const processor = ctx.processors[def.type];
			if (!processor) throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
			processor(schema, ctx, _json, params);
		}
		const parent = schema._zod.parent;
		if (parent) {
			if (!result.ref) result.ref = parent;
			processSchema(parent, ctx, params);
			ctx.seen.get(parent).isParent = true;
		}
	}
	const meta = ctx.metadataRegistry.get(schema);
	if (meta) assignProps(result.schema, meta);
	if (ctx.io === "input" && isTransforming(schema)) {
		delete result.schema.examples;
		delete result.schema.default;
	}
	if (ctx.io === "input" && "_prefault" in result.schema) (_a = result.schema).default ?? (_a.default = result.schema._prefault);
	delete result.schema._prefault;
	return ctx.seen.get(schema).schema;
}
function encodeJSONPointerSegment(segment) {
	return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}
function extractDefs(ctx, schema) {
	const root = ctx.seen.get(schema);
	if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
	if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external) return;
	const idToSchema = /* @__PURE__ */ new Map();
	for (const entry of ctx.seen.entries()) {
		const id = ctx.metadataRegistry.get(entry[0])?.id;
		if (id) {
			const existing = idToSchema.get(id);
			if (existing && existing !== entry[0]) throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
			idToSchema.set(id, entry[0]);
		}
	}
	const makeURI = (entry) => {
		const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
		if (ctx.external) {
			const externalId = ctx.external.registry.get(entry[0])?.id;
			const uriGenerator = ctx.external.uri ?? ((id) => id);
			if (externalId) return { ref: uriGenerator(externalId) };
			const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
			entry[1].defId = id;
			return {
				defId: id,
				ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}`
			};
		}
		const uriPrefix = `#`;
		const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
		if (entry[1] === root && !entry[1].schema.id) return { ref: uriPrefix };
		const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
		return {
			defId,
			ref: defUriPrefix + encodeJSONPointerSegment(defId)
		};
	};
	const extractToDef = (entry) => {
		if (entry[1].schema.$ref) return;
		const seen = entry[1];
		const { ref, defId } = makeURI(entry);
		seen.def = { ...seen.schema };
		if (defId) seen.defId = defId;
		const schema = seen.schema;
		for (const key in schema) delete schema[key];
		schema.$ref = ref;
	};
	if (ctx.cycles === "throw") for (const entry of ctx.seen.entries()) {
		const seen = entry[1];
		if (seen.cycle) throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
	}
	for (const entry of ctx.seen.entries()) {
		const seen = entry[1];
		if (schema === entry[0]) {
			extractToDef(entry);
			continue;
		}
		if (ctx.external) {
			const ext = ctx.external.registry.get(entry[0])?.id;
			if (schema !== entry[0] && ext) {
				extractToDef(entry);
				continue;
			}
		}
		if (ctx.metadataRegistry.get(entry[0])?.id) {
			extractToDef(entry);
			continue;
		}
		if (seen.cycle) {
			extractToDef(entry);
			continue;
		}
		if (seen.count > 1) {
			if (ctx.reused === "ref") extractToDef(entry);
		}
	}
	if (ctx.external) ctx.sharedDefsExtractedFor = ctx.external;
}
/** Rewrites `anyOf: [{type: "a"}, {type: "b"}]` to `type: ["a", "b"]`, which every JSON Schema draft treats as equivalent and most consumers render far better for the nullable case. Only branches that are a bare type assertion qualify — anything carrying a constraint, `$ref`, `const` or metadata is left alone. Runs after `flattenRef`, so a branch an override decorated or `$defs` extraction turned into a `$ref` is no longer bare and correctly stays in `anyOf`. `oneOf` is excluded: `integer` and `number` overlap, so "exactly one" and "at least one" are not the same there. OpenAPI 3.0 is excluded: its `type` must be a single string. */
function compactTypeUnion(schema) {
	const options = schema.anyOf;
	if (!Array.isArray(options) || options.length === 0 || schema.type !== void 0) return;
	const types = [];
	for (const option of options) {
		if (!option || typeof option !== "object") return;
		compactTypeUnion(option);
		const keys = Object.keys(option);
		if (keys.length !== 1 || keys[0] !== "type") return;
		const type = option.type;
		for (const member of Array.isArray(type) ? type : [type]) {
			if (typeof member !== "string") return;
			if (!types.includes(member)) types.push(member);
		}
	}
	delete schema.anyOf;
	schema.type = types.length === 1 ? types[0] : types;
}
/** Keywords `foldIntersection` knows how to combine. Anything else — `$ref`, `patternProperties`,
* an annotation like `description` — makes a member unfoldable, so a constraint this does not
* understand leaves the `allOf` alone instead of being silently dropped or misattributed. */
var FOLDABLE_KEYS = /* @__PURE__ */ new Set([
	"type",
	"properties",
	"required",
	"additionalProperties"
]);
var UNION_KEYS = ["oneOf", "anyOf"];
/** A member's constraint on a key it does not declare itself. A `catchall` states one; `false`, an absent `additionalProperties`, and the empty schema a loose object emits state nothing. */
function undeclaredConstraint(member) {
	const extra = member.additionalProperties;
	if (extra === void 0 || extra === false || typeof extra !== "object" || extra === null) return null;
	return Object.keys(extra).length ? extra : null;
}
/** Combines object members into the single object they describe together, or returns `null` if any of them carries a keyword outside {@link FOLDABLE_KEYS}. */
function foldObjects(members) {
	const objects = [];
	for (const member of members) {
		if (typeof member !== "object" || member.type !== "object") return null;
		for (const key in member) if (!FOLDABLE_KEYS.has(key)) return null;
		objects.push(member);
	}
	const properties = {};
	const required = /* @__PURE__ */ new Set();
	for (const object of objects) {
		for (const key in object.properties) {
			if (Object.prototype.hasOwnProperty.call(properties, key)) continue;
			const parts = [];
			for (const other of objects) {
				const part = other.properties?.[key] ?? undeclaredConstraint(other);
				if (part === null || part === void 0) continue;
				if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part))) parts.push(part);
			}
			assignProp(properties, key, parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts });
		}
		for (const key of object.required ?? []) required.add(key);
	}
	const folded = {
		type: "object",
		properties
	};
	if (required.size) folded.required = [...required];
	if (objects.every((object) => object.additionalProperties === false)) folded.additionalProperties = false;
	else {
		const constraints = [];
		for (const object of objects) {
			const constraint = undeclaredConstraint(object);
			if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint))) constraints.push(constraint);
		}
		if (constraints.length === 1) folded.additionalProperties = constraints[0];
		else if (constraints.length > 1) folded.additionalProperties = { allOf: constraints };
	}
	return folded;
}
/** `additionalProperties` in an `allOf` member sees only that member's own `properties`, so two
* closed object members reject each other's keys and the schema validates nothing. Zod's parser
* pools the key sets instead — `handleIntersectionResults` reports a key as unrecognized only when
* *every* side rejects it — so the emitted schema has to pool them too, and folding the members
* into one object is the encoding that says so on every target.
*
* This runs from `finalize`, after `extractDefs`, which is what keeps it clear of the `$ref`
* machinery: a member extracted into `$defs` is already a `$ref` by now and declines to fold, so it
* keeps its reference and its own closedness rather than being inlined as a stale copy. */
function foldIntersection(json) {
	const allOf = json.allOf;
	if (!Array.isArray(allOf) || allOf.length < 2) return;
	for (const key of FOLDABLE_KEYS) if (key in json) return;
	const unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k])));
	let folded = null;
	if (!unions.length) folded = foldObjects(allOf);
	else {
		const union = unions[0];
		const keyword = UNION_KEYS.find((k) => Array.isArray(union[k]));
		if (Object.keys(union).length !== 1) return;
		const rest = allOf.filter((m) => m !== union);
		const branches = union[keyword].map((branch) => foldObjects([...rest, branch]));
		if (branches.some((b) => !b)) return;
		folded = { [keyword]: branches };
	}
	if (!folded) return;
	delete json.allOf;
	assignProps(json, folded);
}
function finalize(ctx, schema) {
	const root = ctx.seen.get(schema);
	if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
	const flattenRef = (zodSchema) => {
		const seen = ctx.seen.get(zodSchema);
		if (seen.ref === null) return;
		const schema = seen.def ?? seen.schema;
		const _cached = { ...schema };
		const ref = seen.ref;
		seen.ref = null;
		if (ref) {
			flattenRef(ref);
			const refSeen = ctx.seen.get(ref);
			const refSchema = refSeen.schema;
			if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
				schema.allOf = schema.allOf ?? [];
				schema.allOf.push(refSchema);
			} else assignProps(schema, refSchema);
			assignProps(schema, _cached);
			if (zodSchema._zod.parent === ref) for (const key in schema) {
				if (key === "$ref" || key === "allOf") continue;
				if (!(key in _cached)) delete schema[key];
			}
			if (refSchema.$ref && refSeen.def) for (const key in schema) {
				if (key === "$ref" || key === "allOf") continue;
				if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) delete schema[key];
			}
		}
		const parent = zodSchema._zod.parent;
		if (parent && parent !== ref) {
			flattenRef(parent);
			const parentSeen = ctx.seen.get(parent);
			if (parentSeen?.schema.$ref) {
				schema.$ref = parentSeen.schema.$ref;
				if (parentSeen.def) for (const key in schema) {
					if (key === "$ref" || key === "allOf") continue;
					if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) delete schema[key];
				}
			}
		}
		ctx.override({
			zodSchema,
			jsonSchema: schema,
			path: seen.path ?? []
		});
	};
	if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
		for (const entry of [...ctx.seen.entries()].reverse()) flattenRef(entry[0]);
		if (ctx.target !== "openapi-3.0") for (const entry of ctx.seen.entries()) compactTypeUnion(entry[1].def ?? entry[1].schema);
		for (const rewrite of ctx.deferred) rewrite();
		if (ctx.intersections.length) {
			const carriers = /* @__PURE__ */ new Map();
			for (const seen of ctx.seen.values()) for (const json of [seen.schema, seen.def]) {
				const allOf = json?.allOf;
				if (!Array.isArray(allOf)) continue;
				const existing = carriers.get(allOf);
				if (existing) existing.push(json);
				else carriers.set(allOf, [json]);
			}
			for (const allOf of ctx.intersections) for (const json of carriers.get(allOf) ?? []) foldIntersection(json);
		}
	}
	const result = {};
	if (ctx.target === "draft-2020-12") result.$schema = "https://json-schema.org/draft/2020-12/schema";
	else if (ctx.target === "draft-07") result.$schema = "http://json-schema.org/draft-07/schema#";
	else if (ctx.target === "draft-04") result.$schema = "http://json-schema.org/draft-04/schema#";
	else if (ctx.target === "openapi-3.0") {}
	if (ctx.external?.uri) {
		const id = ctx.external.registry.get(schema)?.id;
		if (!id) throw new Error("Schema is missing an `id` property");
		result.$id = ctx.external.uri(id);
	}
	assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
	const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
	if (rootMetaId !== void 0 && result.id === rootMetaId) delete result.id;
	const defs = ctx.external?.defs ?? {};
	if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) for (const entry of ctx.seen.entries()) {
		const seen = entry[1];
		if (seen.def && seen.defId) {
			if (seen.def.id === seen.defId) delete seen.def.id;
			assignProp(defs, seen.defId, seen.def);
		}
	}
	if (ctx.external) ctx.sharedEmitDoneFor = ctx.external;
	if (ctx.external) {} else if (Object.keys(defs).length > 0) {
		if (ctx.target === "draft-2020-12") result.$defs = defs;
		else result.definitions = defs;
	}
	try {
		const finalized = JSON.parse(JSON.stringify(result));
		Object.defineProperty(finalized, "~standard", {
			value: {
				...schema["~standard"],
				jsonSchema: {
					input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
					output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
				}
			},
			enumerable: false,
			writable: false
		});
		return finalized;
	} catch (_err) {
		throw new Error("Error converting schema to JSON.");
	}
}
function isTransforming(_schema, _ctx) {
	const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
	if (ctx.seen.has(_schema)) return false;
	ctx.seen.add(_schema);
	const def = _schema._zod.def;
	if (def.type === "transform") return true;
	if (def.type === "array") return isTransforming(def.element, ctx);
	if (def.type === "set") return isTransforming(def.valueType, ctx);
	if (def.type === "lazy") return isTransforming(def.getter(), ctx);
	if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") return isTransforming(def.innerType, ctx);
	if (def.type === "intersection") return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
	if (def.type === "record" || def.type === "map") return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
	if (def.type === "pipe") {
		if (_schema._zod.traits.has("$ZodCodec")) return true;
		return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
	}
	if (def.type === "object") {
		for (const key in def.shape) if (isTransforming(def.shape[key], ctx)) return true;
		return false;
	}
	if (def.type === "union") {
		for (const option of def.options) if (isTransforming(option, ctx)) return true;
		return false;
	}
	if (def.type === "tuple") {
		for (const item of def.items) if (isTransforming(item, ctx)) return true;
		if (def.rest && isTransforming(def.rest, ctx)) return true;
		return false;
	}
	return false;
}
/**
* Creates a toJSONSchema method for a schema instance.
* This encapsulates the logic of initializing context, processing, extracting defs, and finalizing.
*/
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
	const ctx = initializeContext({
		...params,
		processors
	});
	processSchema(schema, ctx);
	extractDefs(ctx, schema);
	return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
	const { libraryOptions, target } = params ?? {};
	const ctx = initializeContext({
		...libraryOptions ?? {},
		target,
		io,
		processors
	});
	processSchema(schema, ctx);
	extractDefs(ctx, schema);
	return finalize(ctx, schema);
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/json-schema-processors.js
var narrowMin = (agg, key, value) => {
	if (agg[key] === void 0 || value > agg[key]) agg[key] = value;
};
var narrowMax = (agg, key, value) => {
	if (agg[key] === void 0 || value < agg[key]) agg[key] = value;
};
var narrowBoth = (agg, value) => {
	narrowMin(agg, "minimum", value);
	narrowMax(agg, "maximum", value);
};
var addDivisor = (agg, value) => {
	agg.multipleOf ?? (agg.multipleOf = []);
	if (!agg.multipleOf.includes(value)) agg.multipleOf.push(value);
};
var addPattern = (agg, pattern) => {
	agg.patterns ?? (agg.patterns = /* @__PURE__ */ new Set());
	agg.patterns.add(pattern);
};
var intersectMime = (agg, mime) => {
	agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
};
var setFormat = (agg, format) => {
	agg.format = format;
	if (format.includes("int")) agg.isInt = true;
};
var minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
var maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
var formatContributor = (ranges) => (agg, def) => {
	setFormat(agg, def.format);
	const [minimum, maximum] = ranges[def.format];
	narrowMin(agg, "minimum", minimum);
	narrowMax(agg, "maximum", maximum);
};
var contributors = {
	greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
	less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
	multiple_of: (agg, def) => addDivisor(agg, def.value),
	number_format: formatContributor(NUMBER_FORMAT_RANGES),
	bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
	min_length: minContributor,
	max_length: maxContributor,
	length_equals: (agg, def) => narrowBoth(agg, def.length),
	min_size: minContributor,
	max_size: maxContributor,
	size_equals: (agg, def) => narrowBoth(agg, def.size),
	string_format: (agg, def) => {
		setFormat(agg, def.format);
		if (def.pattern) addPattern(agg, def.pattern);
		if (def.format === "base64" || def.format === "base64url") agg.contentEncoding = def.format;
		if (def.local || def.precision === -1) agg.laxFormat = true;
	},
	mime_type: (agg, def) => intersectMime(agg, def.mime)
};
function aggregateChecks(schema) {
	const agg = {};
	const def = schema._zod.def;
	const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
	for (const ch of list) contributors[ch._zod.def.check]?.(agg, ch._zod.def);
	const bag = schema._zod.bag;
	if (bag.minimum !== void 0) narrowMin(agg, "minimum", bag.minimum);
	if (bag.exclusiveMinimum !== void 0) narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
	if (bag.maximum !== void 0) narrowMax(agg, "maximum", bag.maximum);
	if (bag.exclusiveMaximum !== void 0) narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
	if (bag.multipleOf !== void 0) addDivisor(agg, bag.multipleOf);
	if (bag.format !== void 0) {
		agg.format ?? (agg.format = bag.format);
		if (bag.format.includes("int")) agg.isInt = true;
	}
	if (bag.mime) intersectMime(agg, bag.mime);
	for (const pattern of bag.patterns ?? []) addPattern(agg, pattern);
	return agg;
}
var formatMap = {
	guid: "uuid",
	url: "uri",
	datetime: "date-time",
	json_string: "json-string",
	regex: ""
};
var exactPatterns = /* @__PURE__ */ new Map([[base64Charset, base64], [base64urlCharset, base64url]]);
var exactPattern = (p) => exactPatterns.get(p) ?? p;
var stringProcessor = (schema, ctx, _json, _params) => {
	const json = _json;
	json.type = "string";
	const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
	if (typeof minimum === "number") json.minLength = minimum;
	if (typeof maximum === "number") json.maxLength = maximum;
	if (format) {
		json.format = formatMap[format] ?? format;
		if (json.format === "") delete json.format;
		if (format === "time" || laxFormat) delete json.format;
	}
	if (contentEncoding) json.contentEncoding = contentEncoding;
	if (patterns && patterns.size > 0) {
		const patternList = [...patterns].map(exactPattern);
		if (patternList.length === 1) json.pattern = patternList[0].source;
		else if (patternList.length > 1) json.allOf = [...patternList.map((regex) => ({
			...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
			pattern: regex.source
		}))];
	}
};
var numberProcessor = (schema, ctx, _json, params) => {
	const json = _json;
	const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
	json.type = isInt ? "integer" : "number";
	const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
	const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
	const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
	if (exMin) {
		if (legacy) {
			json.minimum = exclusiveMinimum;
			json.exclusiveMinimum = true;
		} else json.exclusiveMinimum = exclusiveMinimum;
	} else if (typeof minimum === "number") json.minimum = minimum;
	if (exMax) {
		if (legacy) {
			json.maximum = exclusiveMaximum;
			json.exclusiveMaximum = true;
		} else json.exclusiveMaximum = exclusiveMaximum;
	} else if (typeof maximum === "number") json.maximum = maximum;
	if (multipleOf) {
		const divisors = /* @__PURE__ */ new Set();
		for (const divisor of multipleOf) if (Number.isFinite(divisor) && divisor !== 0) divisors.add(Math.abs(divisor));
		else handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
		const [first, ...rest] = divisors;
		if (first !== void 0) json.multipleOf = first;
		if (rest.length) json.allOf = [...json.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))];
	}
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
	json.type = "boolean";
};
var neverProcessor = (_schema, _ctx, json, _params) => {
	json.not = {};
};
var enumProcessor = (schema, _ctx, json, _params) => {
	const values = getEnumValues(schema._zod.def.entries);
	if (values.length === 0) {
		json.not = {};
		return;
	}
	if (values.every((v) => typeof v === "number")) json.type = "number";
	if (values.every((v) => typeof v === "string")) json.type = "string";
	json.enum = values;
};
var literalProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	if (def.values.length === 0) {
		json.not = {};
		return;
	}
	const vals = [];
	for (const val of def.values) if (val === void 0) {
		if (handleUnrepresentable(schema, ctx, json, params, "Literal `undefined` cannot be represented in JSON Schema")) return;
	} else if (typeof val === "bigint") {
		if (handleUnrepresentable(schema, ctx, json, params, "BigInt literals cannot be represented in JSON Schema")) return;
		vals.push(Number(val));
	} else vals.push(val);
	if (vals.length === 0) {} else if (vals.length === 1) {
		const val = vals[0];
		json.type = val === null ? "null" : typeof val;
		if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") json.enum = [val];
		else json.const = val;
	} else {
		if (vals.every((v) => typeof v === "number")) json.type = "number";
		if (vals.every((v) => typeof v === "string")) json.type = "string";
		if (vals.every((v) => typeof v === "boolean")) json.type = "boolean";
		if (vals.every((v) => v === null)) json.type = "null";
		json.enum = vals;
	}
};
var customProcessor = (schema, ctx, json, params) => {
	handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
};
var transformProcessor = (schema, ctx, json, params) => {
	handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
};
var arrayProcessor = (schema, ctx, _json, params) => {
	const json = _json;
	const def = schema._zod.def;
	const { minimum, maximum } = aggregateChecks(schema);
	if (typeof minimum === "number") json.minItems = minimum;
	if (typeof maximum === "number") json.maxItems = maximum;
	json.type = "array";
	json.items = processSchema(def.element, ctx, {
		...params,
		path: [...params.path, "items"]
	});
};
function inputOptin(schema) {
	const def = schema._zod.def;
	if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) return inputOptin(def.out);
	if (def.type === "catch") return inputOptin(def.innerType);
	return schema._zod.optin;
}
var objectProcessor = (schema, ctx, _json, params) => {
	const json = _json;
	const def = schema._zod.def;
	const shape = def.shape;
	if (Object.getOwnPropertySymbols(shape).length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) return;
	json.type = "object";
	json.properties = {};
	for (const key in shape) assignProp(json.properties, key, processSchema(shape[key], ctx, {
		...params,
		path: [
			...params.path,
			"properties",
			key
		]
	}));
	const requiredKeys = [];
	for (const key of Object.keys(shape)) {
		const field = def.shape[key];
		if (ctx.io === "input" ? inputOptin(field) === void 0 : field._zod.optout === void 0) requiredKeys.push(key);
	}
	if (requiredKeys.length > 0) json.required = requiredKeys;
	if (def.catchall?._zod.def.type === "never") json.additionalProperties = false;
	else if (!def.catchall) {
		if (ctx.io === "output") json.additionalProperties = false;
	} else if (def.catchall) json.additionalProperties = processSchema(def.catchall, ctx, {
		...params,
		path: [...params.path, "additionalProperties"]
	});
};
var unionProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	const isExclusive = def.inclusive === false;
	const options = def.options.map((x, i) => processSchema(x, ctx, {
		...params,
		path: [
			...params.path,
			isExclusive ? "oneOf" : "anyOf",
			i
		]
	}));
	if (isExclusive) json.oneOf = options;
	else json.anyOf = options;
};
var intersectionProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	const a = processSchema(def.left, ctx, {
		...params,
		path: [
			...params.path,
			"allOf",
			0
		]
	});
	const b = processSchema(def.right, ctx, {
		...params,
		path: [
			...params.path,
			"allOf",
			1
		]
	});
	const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
	const allOf = [...isSimpleIntersection(a) ? a.allOf : [a], ...isSimpleIntersection(b) ? b.allOf : [b]];
	json.allOf = allOf;
	ctx.intersections.push(allOf);
};
/** JSON object keys are always strings, so a numeric record key schema is re-expressed over the
* numeric-string form the record parser matches. Deferred to `finalize`, after the flatten: a key
* behind a wrapper only carries its own `type` before then, and a union key only has its branches.
*
* A numeric bound cannot apply to a property name, so `minimum` and its siblings are dropped rather
* than carried over: keeping them beside `type: "string"` reproduces the match-nothing schema this
* exists to fix. A key that carries one therefore emits wider than the record parses — `z.record(z.number().min(5), V)`
* accepts `"3"` — which is the deliberate trade, since throwing on it would reject an ordinary schema
* outright. */
function stringifyKeyNames(bySchema, json, visited) {
	if (json.$ref) {
		if (visited.has(json)) return json;
		visited.add(json);
		const def = bySchema.get(json)?.def;
		if (!def) return json;
		const inlined = stringifyKeyNames(bySchema, def, visited);
		return inlined === def ? json : inlined;
	}
	for (const keyword of ["anyOf", "oneOf"]) {
		const branches = json[keyword];
		if (!Array.isArray(branches)) continue;
		const mapped = branches.map((branch) => stringifyKeyNames(bySchema, branch, visited));
		if (mapped.some((branch, i) => branch !== branches[i])) json = {
			...json,
			[keyword]: mapped
		};
	}
	const types = Array.isArray(json.type) ? json.type : [json.type];
	const numericType = !types.includes("string") && types.some((t) => t === "number" || t === "integer");
	const values = json.enum ?? (json.const !== void 0 ? [json.const] : void 0);
	if (!numericType && !values?.some((v) => typeof v === "number")) return json;
	const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf, format, id, ...rest } = json;
	if (rest.enum) rest.enum = rest.enum.map((v) => typeof v === "number" ? String(v) : v);
	else if (typeof rest.const === "number") rest.const = String(rest.const);
	if (!numericType) return rest;
	rest.type = "string";
	if (!values) rest.pattern = (types.includes("number") ? number$1 : integer).source;
	return rest;
}
/** Every record of one conversion, so the carriers are found in a single pass rather than once per record. */
var pendingRecords = /* @__PURE__ */ new WeakMap();
function rewriteKeyNames(ctx) {
	const bySchema = /* @__PURE__ */ new Map();
	for (const entry of ctx.seen.values()) if (entry.def && !bySchema.has(entry.schema)) bySchema.set(entry.schema, entry);
	const rewrites = /* @__PURE__ */ new Map();
	for (const record of pendingRecords.get(ctx) ?? []) {
		const seen = ctx.seen.get(record);
		const names = (seen?.def ?? seen?.schema)?.propertyNames;
		if (!names || names === true || rewrites.has(names)) continue;
		const rewritten = stringifyKeyNames(bySchema, names, /* @__PURE__ */ new Set());
		if (rewritten !== names) rewrites.set(names, rewritten);
	}
	if (!rewrites.size) return;
	for (const entry of ctx.seen.values()) for (const carrier of [entry.schema, entry.def]) {
		const rewritten = carrier && rewrites.get(carrier.propertyNames);
		if (rewritten) carrier.propertyNames = rewritten;
	}
}
var recordProcessor = (schema, ctx, _json, params) => {
	const json = _json;
	const def = schema._zod.def;
	json.type = "object";
	const keyType = def.keyType;
	const patterns = aggregateChecks(keyType).patterns;
	if (def.mode === "loose" && patterns && patterns.size > 0) {
		const valueSchema = processSchema(def.valueType, ctx, {
			...params,
			path: [
				...params.path,
				"patternProperties",
				"*"
			]
		});
		json.patternProperties = {};
		for (const pattern of patterns) assignProp(json.patternProperties, exactPattern(pattern).source, valueSchema);
	} else {
		if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
			json.propertyNames = processSchema(def.keyType, ctx, {
				...params,
				path: [...params.path, "propertyNames"]
			});
			let pending = pendingRecords.get(ctx);
			if (!pending) {
				pending = [];
				pendingRecords.set(ctx, pending);
				ctx.deferred.push(() => rewriteKeyNames(ctx));
			}
			pending.push(schema);
		}
		json.additionalProperties = processSchema(def.valueType, ctx, {
			...params,
			path: [...params.path, "additionalProperties"]
		});
	}
	const keyValues = keyType._zod.values;
	const omittableOnInput = ctx.io === "input" && inputOptin(def.valueType) !== void 0;
	if (keyValues && !def.partial && !omittableOnInput) {
		const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
		if (validKeyValues.length > 0) json.required = validKeyValues.map(String);
	}
};
var nullableProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	const inner = processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	if (ctx.target === "openapi-3.0") {
		seen.ref = def.innerType;
		json.nullable = true;
	} else json.anyOf = [inner, { type: "null" }];
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
	const def = schema._zod.def;
	processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
};
/** Round-trips a default value through JSON so the emitted schema is guaranteed to be valid JSON.
* A BigInt has no reliable encoding, so it goes through `unrepresentable` like any other
* unrepresentable value. Returns a sentinel when the caller must not write a default of its own. */
var UNREPRESENTABLE_DEFAULT = Symbol();
function serializeDefaultValue(value, schema, ctx, json, params) {
	let unrepresentable = false;
	const serialized = JSON.stringify(value, (_, val) => {
		if (typeof val !== "bigint") return val;
		unrepresentable = true;
		return null;
	});
	if (!unrepresentable) return JSON.parse(serialized);
	handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema");
	return UNREPRESENTABLE_DEFAULT;
}
var defaultProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
	if (value !== UNREPRESENTABLE_DEFAULT) json.default = value;
};
var prefaultProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	if (ctx.io !== "input") return;
	const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
	if (value !== UNREPRESENTABLE_DEFAULT) json._prefault = value;
};
var catchProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	let catchValue;
	try {
		catchValue = def.catchValue(void 0);
	} catch {
		handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
		return;
	}
	json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
	const def = schema._zod.def;
	const inIsTransform = def.in._zod.traits.has("$ZodTransform");
	const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
	processSchema(innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
	const def = schema._zod.def;
	processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
	json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
	const def = schema._zod.def;
	processSchema(def.innerType, ctx, params);
	const seen = ctx.seen.get(schema);
	seen.ref = def.innerType;
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/errors.js
var _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function _lazyMethod(proto, key, make) {
	Object.defineProperty(proto, key, {
		configurable: true,
		enumerable: false,
		get() {
			const value = make(this);
			Object.defineProperty(this, key, {
				value,
				configurable: true,
				writable: true
			});
			return value;
		},
		set(value) {
			Object.defineProperty(this, key, {
				value,
				configurable: true,
				writable: true
			});
		}
	});
}
var initializer = (inst, issues) => {
	$ZodError.init(inst, issues);
	inst.name = "ZodError";
	const proto = Object.getPrototypeOf(inst);
	if (_installedErrorProtos.has(proto)) return;
	_installedErrorProtos.add(proto);
	_lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper));
	_lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper));
	_lazyMethod(proto, "addIssue", (self) => (issue) => {
		self.issues.push(issue);
		self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
	});
	_lazyMethod(proto, "addIssues", (self) => (issues) => {
		self.issues.push(...issues);
		self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
	});
	Object.defineProperty(proto, "isEmpty", {
		configurable: true,
		enumerable: false,
		get() {
			return this.issues.length === 0;
		}
	});
};
var ZodRealError = /*@__PURE__*/ $constructor("ZodError", initializer, void 0, { Parent: Error });
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/parse.js
var parse = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/schemas.js
function _ensureDefaultLocale() {
	if (!globalConfig.localeError) config(en_default());
}
function _ensureDefaultMemoizer() {
	if (!globalConfig.memoizer) config({ memoizer: memoizer() });
}
var ZodType = /*@__PURE__*/ $constructor("ZodType", (inst, def) => {
	_ensureDefaultLocale();
	$ZodType.init(inst, def);
	inst.def = def;
	inst.type = def.type;
	return inst;
}, {
	check(...chks) {
		const def = this.def;
		return this.clone(mergeDefs(def, { checks: [...def.checks ?? [], ...chks.map((ch) => typeof ch === "function" ? { _zod: {
			check: ch,
			def: { check: "custom" },
			onattach: []
		} } : ch)] }), { parent: true });
	},
	with(...chks) {
		return this.check(...chks);
	},
	clone(def, params) {
		return clone(this, def, params);
	},
	brand() {
		return this;
	},
	register(reg, meta) {
		reg.add(this, meta);
		return this;
	},
	refine(check, params) {
		return this.check(refine(check, params));
	},
	superRefine(refinement, params) {
		return this.check(superRefine(refinement, params));
	},
	overwrite(fn) {
		return this.check(/* @__PURE__ */ _overwrite(fn));
	},
	optional() {
		return optional(this);
	},
	exactOptional() {
		return exactOptional(this);
	},
	nullable() {
		return nullable(this);
	},
	nullish() {
		return optional(nullable(this));
	},
	nonoptional(params) {
		return nonoptional(this, params);
	},
	array() {
		return array(this);
	},
	or(arg) {
		return union([this, arg]);
	},
	and(arg) {
		return intersection(this, arg);
	},
	transform(tx) {
		return pipe(this, transform(tx));
	},
	default(d) {
		return _default(this, d);
	},
	prefault(d) {
		return prefault(this, d);
	},
	catch(params) {
		return _catch(this, params);
	},
	pipe(target) {
		return pipe(this, target);
	},
	readonly() {
		return readonly(this);
	},
	describe(description) {
		const cl = this.clone();
		globalRegistry.add(cl, { description });
		return cl;
	},
	meta(...args) {
		if (args.length === 0) return globalRegistry.get(this);
		const cl = this.clone();
		globalRegistry.add(cl, args[0]);
		return cl;
	},
	isOptional() {
		return this.safeParse(void 0).success;
	},
	isNullable() {
		return this.safeParse(null).success;
	},
	apply(fn, ...args) {
		return args.length === 0 ? fn(this) : fn(this, ...args);
	},
	get "~standard"() {
		return hide(this, "~standard", {
			...standardProps(this),
			jsonSchema: {
				input: createStandardJSONSchemaMethod(this, "input"),
				output: createStandardJSONSchemaMethod(this, "output")
			}
		});
	},
	set "~standard"(value) {
		own(this, "~standard", value);
	},
	parse: function _parse(data, params) {
		return parse(this, data, params, { callee: _parse });
	},
	parseAsync: async function _parseAsync(data, params) {
		return await parseAsync(this, data, params, { callee: _parseAsync });
	},
	safeParse(data, params) {
		return safeParse(this, data, params);
	},
	async safeParseAsync(data, params) {
		return safeParseAsync(this, data, params);
	},
	get spa() {
		return this?.safeParseAsync;
	},
	set spa(value) {
		own(this, "spa", value);
	},
	validate(data, params) {
		return validate(this, data, params);
	},
	validateAsync(data, params) {
		return validateAsync$1(this, data, params);
	},
	encode: function _encode(data, params) {
		return encode(this, data, params, { callee: _encode });
	},
	decode: function _decode(data, params) {
		return decode(this, data, params, { callee: _decode });
	},
	encodeAsync: async function _encodeAsync(data, params) {
		return await encodeAsync(this, data, params, { callee: _encodeAsync });
	},
	decodeAsync: async function _decodeAsync(data, params) {
		return await decodeAsync(this, data, params, { callee: _decodeAsync });
	},
	safeEncode(data, params) {
		return safeEncode(this, data, params);
	},
	safeDecode(data, params) {
		return safeDecode(this, data, params);
	},
	async safeEncodeAsync(data, params) {
		return safeEncodeAsync(this, data, params);
	},
	async safeDecodeAsync(data, params) {
		return safeDecodeAsync(this, data, params);
	},
	toJSONSchema(params) {
		return createToJSONSchemaMethod(this, {})(params);
	},
	get description() {
		return globalRegistry.get(this)?.description;
	},
	get _def() {
		return this._zod.def;
	}
});
/** @internal */
var _ZodString = /*@__PURE__*/ $constructor("_ZodString", (inst, def) => {
	$ZodString.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
}, /*@__PURE__*/ derived({
	format: (inst) => aggregateChecks(inst).format ?? null,
	minLength: (inst) => aggregateChecks(inst).minimum ?? null,
	maxLength: (inst) => aggregateChecks(inst).maximum ?? null
}, {
	regex(...args) {
		return this.check(/* @__PURE__ */ _regex(...args));
	},
	includes(...args) {
		return this.check(/* @__PURE__ */ _includes(...args));
	},
	startsWith(...args) {
		return this.check(/* @__PURE__ */ _startsWith(...args));
	},
	endsWith(...args) {
		return this.check(/* @__PURE__ */ _endsWith(...args));
	},
	min(...args) {
		return this.check(/* @__PURE__ */ _minLength(...args));
	},
	max(...args) {
		return this.check(/* @__PURE__ */ _maxLength(...args));
	},
	length(...args) {
		return this.check(/* @__PURE__ */ _length(...args));
	},
	nonempty(...args) {
		return this.check(/* @__PURE__ */ _minLength(1, ...args));
	},
	lowercase(params) {
		return this.check(/* @__PURE__ */ _lowercase(params));
	},
	uppercase(params) {
		return this.check(/* @__PURE__ */ _uppercase(params));
	},
	trim() {
		return this.check(/* @__PURE__ */ _trim());
	},
	normalize(...args) {
		return this.check(/* @__PURE__ */ _normalize(...args));
	},
	toLowerCase() {
		return this.check(/* @__PURE__ */ _toLowerCase());
	},
	toUpperCase() {
		return this.check(/* @__PURE__ */ _toUpperCase());
	},
	slugify() {
		return this.check(/* @__PURE__ */ _slugify());
	}
}));
var ZodString = /*@__PURE__*/ $constructor("ZodString", (inst, def) => {
	$ZodString.init(inst, def);
	_ZodString.init(inst, def);
}, {
	email(params) {
		return this.check(/* @__PURE__ */ _email(ZodEmail, params));
	},
	url(params) {
		return this.check(/* @__PURE__ */ _url(ZodURL, params));
	},
	jwt(params) {
		return this.check(/* @__PURE__ */ _jwt(ZodJWT, params));
	},
	emoji(params) {
		return this.check(/* @__PURE__ */ _emoji(ZodEmoji, params));
	},
	guid(params) {
		return this.check(/* @__PURE__ */ _guid(ZodGUID, params));
	},
	uuid(params) {
		return this.check(/* @__PURE__ */ _uuid(ZodUUID, params));
	},
	uuidv4(params) {
		return this.check(/* @__PURE__ */ _uuidv4(ZodUUID, params));
	},
	uuidv6(params) {
		return this.check(/* @__PURE__ */ _uuidv6(ZodUUID, params));
	},
	uuidv7(params) {
		return this.check(/* @__PURE__ */ _uuidv7(ZodUUID, params));
	},
	nanoid(params) {
		return this.check(/* @__PURE__ */ _nanoid(ZodNanoID, params));
	},
	cuid(params) {
		return this.check(/* @__PURE__ */ _cuid(ZodCUID, params));
	},
	cuid2(params) {
		return this.check(/* @__PURE__ */ _cuid2(ZodCUID2, params));
	},
	ulid(params) {
		return this.check(/* @__PURE__ */ _ulid(ZodULID, params));
	},
	base64(params) {
		return this.check(/* @__PURE__ */ _base64(ZodBase64, params));
	},
	base64url(params) {
		return this.check(/* @__PURE__ */ _base64url(ZodBase64URL, params));
	},
	xid(params) {
		return this.check(/* @__PURE__ */ _xid(ZodXID, params));
	},
	ksuid(params) {
		return this.check(/* @__PURE__ */ _ksuid(ZodKSUID, params));
	},
	ipv4(params) {
		return this.check(/* @__PURE__ */ _ipv4(ZodIPv4, params));
	},
	ipv6(params) {
		return this.check(/* @__PURE__ */ _ipv6(ZodIPv6, params));
	},
	cidrv4(params) {
		return this.check(/* @__PURE__ */ _cidrv4(ZodCIDRv4, params));
	},
	cidrv6(params) {
		return this.check(/* @__PURE__ */ _cidrv6(ZodCIDRv6, params));
	},
	e164(params) {
		return this.check(/* @__PURE__ */ _e164(ZodE164, params));
	},
	datetime(params) {
		return this.check(/* @__PURE__ */ _isoDateTime(ZodISODateTime, params));
	},
	date(params) {
		return this.check(/* @__PURE__ */ _isoDate(ZodISODate, params));
	},
	time(params) {
		return this.check(/* @__PURE__ */ _isoTime(ZodISOTime, params));
	},
	duration(params) {
		return this.check(/* @__PURE__ */ _isoDuration(ZodISODuration, params));
	}
});
function string(params) {
	return /* @__PURE__ */ _string(ZodString, params);
}
var ZodStringFormat = /*@__PURE__*/ $constructor("ZodStringFormat", (inst, def) => {
	$ZodStringFormat.init(inst, def);
	_ZodString.init(inst, def);
});
var ZodISODateTime = /*@__PURE__*/ $constructor("ZodISODateTime", (inst, def) => {
	$ZodISODateTime.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodISODate = /*@__PURE__*/ $constructor("ZodISODate", (inst, def) => {
	$ZodISODate.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodISOTime = /*@__PURE__*/ $constructor("ZodISOTime", (inst, def) => {
	$ZodISOTime.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodISODuration = /*@__PURE__*/ $constructor("ZodISODuration", (inst, def) => {
	$ZodISODuration.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodEmail = /*@__PURE__*/ $constructor("ZodEmail", (inst, def) => {
	$ZodEmail.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodGUID = /*@__PURE__*/ $constructor("ZodGUID", (inst, def) => {
	$ZodGUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodUUID = /*@__PURE__*/ $constructor("ZodUUID", (inst, def) => {
	$ZodUUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodURL = /*@__PURE__*/ $constructor("ZodURL", (inst, def) => {
	$ZodURL.init(inst, def);
	ZodStringFormat.init(inst, def);
});
function url(params) {
	return /* @__PURE__ */ _url(ZodURL, params);
}
var ZodEmoji = /*@__PURE__*/ $constructor("ZodEmoji", (inst, def) => {
	$ZodEmoji.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodNanoID = /*@__PURE__*/ $constructor("ZodNanoID", (inst, def) => {
	$ZodNanoID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
/**
* @deprecated CUID v1 is deprecated by its authors due to information leakage
* (timestamps embedded in the id). Use {@link ZodCUID2} instead.
* See https://github.com/paralleldrive/cuid.
*/
var ZodCUID = /*@__PURE__*/ $constructor("ZodCUID", (inst, def) => {
	$ZodCUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /*@__PURE__*/ $constructor("ZodCUID2", (inst, def) => {
	$ZodCUID2.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodULID = /*@__PURE__*/ $constructor("ZodULID", (inst, def) => {
	$ZodULID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodXID = /*@__PURE__*/ $constructor("ZodXID", (inst, def) => {
	$ZodXID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodKSUID = /*@__PURE__*/ $constructor("ZodKSUID", (inst, def) => {
	$ZodKSUID.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /*@__PURE__*/ $constructor("ZodIPv4", (inst, def) => {
	$ZodIPv4.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /*@__PURE__*/ $constructor("ZodIPv6", (inst, def) => {
	$ZodIPv6.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /*@__PURE__*/ $constructor("ZodCIDRv4", (inst, def) => {
	$ZodCIDRv4.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /*@__PURE__*/ $constructor("ZodCIDRv6", (inst, def) => {
	$ZodCIDRv6.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodBase64 = /*@__PURE__*/ $constructor("ZodBase64", (inst, def) => {
	$ZodBase64.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /*@__PURE__*/ $constructor("ZodBase64URL", (inst, def) => {
	$ZodBase64URL.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodE164 = /*@__PURE__*/ $constructor("ZodE164", (inst, def) => {
	$ZodE164.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodJWT = /*@__PURE__*/ $constructor("ZodJWT", (inst, def) => {
	$ZodJWT.init(inst, def);
	ZodStringFormat.init(inst, def);
});
var ZodNumber = /*@__PURE__*/ $constructor("ZodNumber", (inst, def) => {
	$ZodNumber.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
	inst.isFinite = true;
}, /*@__PURE__*/ derived({
	minValue: (inst) => {
		const { minimum, exclusiveMinimum } = aggregateChecks(inst);
		return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
	},
	maxValue: (inst) => {
		const { maximum, exclusiveMaximum } = aggregateChecks(inst);
		return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
	},
	isInt: (inst) => {
		const { isInt, multipleOf } = aggregateChecks(inst);
		return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
	},
	format: (inst) => aggregateChecks(inst).format ?? null
}, {
	gt(value, params) {
		return this.check(/* @__PURE__ */ _gt(value, params));
	},
	gte(value, params) {
		return this.check(/* @__PURE__ */ _gte(value, params));
	},
	min(value, params) {
		return this.check(/* @__PURE__ */ _gte(value, params));
	},
	lt(value, params) {
		return this.check(/* @__PURE__ */ _lt(value, params));
	},
	lte(value, params) {
		return this.check(/* @__PURE__ */ _lte(value, params));
	},
	max(value, params) {
		return this.check(/* @__PURE__ */ _lte(value, params));
	},
	int(params) {
		return this.check(int(params));
	},
	safe(params) {
		return this.check(int(params));
	},
	positive(params) {
		return this.check(/* @__PURE__ */ _gt(0, params));
	},
	nonnegative(params) {
		return this.check(/* @__PURE__ */ _gte(0, params));
	},
	negative(params) {
		return this.check(/* @__PURE__ */ _lt(0, params));
	},
	nonpositive(params) {
		return this.check(/* @__PURE__ */ _lte(0, params));
	},
	multipleOf(value, params) {
		return this.check(/* @__PURE__ */ _multipleOf(value, params));
	},
	step(value, params) {
		return this.check(/* @__PURE__ */ _multipleOf(value, params));
	},
	finite() {
		return this;
	}
}));
function number(params) {
	return /* @__PURE__ */ _number(ZodNumber, params);
}
var ZodNumberFormat = /*@__PURE__*/ $constructor("ZodNumberFormat", (inst, def) => {
	$ZodNumberFormat.init(inst, def);
	ZodNumber.init(inst, def);
});
function int(params) {
	return /* @__PURE__ */ _int(ZodNumberFormat, params);
}
var ZodBoolean = /*@__PURE__*/ $constructor("ZodBoolean", (inst, def) => {
	$ZodBoolean.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean(params) {
	return /* @__PURE__ */ _boolean(ZodBoolean, params);
}
var ZodUnknown = /*@__PURE__*/ $constructor("ZodUnknown", (inst, def) => {
	$ZodUnknown.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => void 0;
});
function unknown() {
	return /* @__PURE__ */ _unknown(ZodUnknown);
}
var ZodNever = /*@__PURE__*/ $constructor("ZodNever", (inst, def) => {
	$ZodNever.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
	return /* @__PURE__ */ _never(ZodNever, params);
}
var ZodArray = /*@__PURE__*/ $constructor("ZodArray", (inst, def) => {
	_ensureDefaultMemoizer();
	$ZodArray.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
	inst.element = def.element;
}, {
	min(n, params) {
		return this.check(/* @__PURE__ */ _minLength(n, params));
	},
	nonempty(params) {
		return this.check(/* @__PURE__ */ _minLength(1, params));
	},
	max(n, params) {
		return this.check(/* @__PURE__ */ _maxLength(n, params));
	},
	length(n, params) {
		return this.check(/* @__PURE__ */ _length(n, params));
	},
	unwrap() {
		return this.element;
	}
});
function array(element, params) {
	return /* @__PURE__ */ _array(ZodArray, element, params);
}
var ZodObject = /*@__PURE__*/ $constructor("ZodObject", (inst, def) => {
	_ensureDefaultMemoizer();
	$ZodObjectJIT.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
	installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
}, {
	keyof() {
		return _enum(Object.keys(this._zod.def.shape));
	},
	catchall(catchall) {
		return this.clone(mergeDefs(this._zod.def, { catchall }));
	},
	passthrough() {
		return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
	},
	loose() {
		return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
	},
	strict() {
		return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
	},
	strip() {
		return this.clone(mergeDefs(this._zod.def, { catchall: void 0 }));
	},
	extend(incoming) {
		return extend(this, incoming);
	},
	safeExtend(incoming) {
		return safeExtend(this, incoming);
	},
	merge(other) {
		return merge(this, other);
	},
	pick(mask) {
		return pick(this, mask);
	},
	omit(mask) {
		return omit(this, mask);
	},
	partial(...args) {
		return partial(ZodOptional, this, args[0]);
	},
	exactPartial(...args) {
		return partial(ZodExactOptional, this, args[0], "exactPartial");
	},
	required(...args) {
		return required(ZodNonOptional, this, args[0]);
	}
});
function object(shape, params) {
	return new ZodObject({
		type: "object",
		shape: shape ?? {},
		...normalizeParams(params)
	});
}
var ZodUnion = /*@__PURE__*/ $constructor("ZodUnion", (inst, def) => {
	$ZodUnion.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
	inst.options = def.options;
});
function union(options, params) {
	return new ZodUnion({
		type: "union",
		options,
		...normalizeParams(params)
	});
}
var ZodDiscriminatedUnion = /*@__PURE__*/ $constructor("ZodDiscriminatedUnion", (inst, def) => {
	ZodUnion.init(inst, def);
	$ZodDiscriminatedUnion.init(inst, def);
});
function discriminatedUnion(discriminator, options, params) {
	return new ZodDiscriminatedUnion({
		type: "union",
		options,
		discriminator,
		...normalizeParams(params)
	});
}
var ZodIntersection = /*@__PURE__*/ $constructor("ZodIntersection", (inst, def) => {
	$ZodIntersection.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
	return new ZodIntersection({
		type: "intersection",
		left,
		right
	});
}
var ZodRecord = /*@__PURE__*/ $constructor("ZodRecord", (inst, def) => {
	_ensureDefaultMemoizer();
	$ZodRecord.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
	inst.keyType = def.keyType;
	inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
	if (!valueType || !valueType._zod) return new ZodRecord({
		type: "record",
		keyType: string(),
		valueType: keyType,
		...normalizeParams(valueType)
	});
	return new ZodRecord({
		type: "record",
		keyType,
		valueType,
		...normalizeParams(params)
	});
}
function partialRecord(keyType, valueType, params) {
	return new ZodRecord({
		type: "record",
		keyType,
		valueType,
		...normalizeParams(params),
		partial: true
	});
}
var ZodEnum = /*@__PURE__*/ $constructor("ZodEnum", (inst, def) => {
	$ZodEnum.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
	inst.enum = def.entries;
	inst.options = [...inst._zod.values];
	const keys = new Set(Object.keys(def.entries));
	inst.extract = (values, params) => {
		const newEntries = {};
		for (const value of values) if (keys.has(value)) newEntries[value] = def.entries[value];
		else throw new Error(`Key ${value} not found in enum`);
		return new ZodEnum({
			...def,
			checks: [],
			...normalizeParams(params),
			entries: newEntries
		});
	};
	inst.exclude = (values, params) => {
		const newEntries = { ...def.entries };
		for (const value of values) if (keys.has(value)) delete newEntries[value];
		else throw new Error(`Key ${value} not found in enum`);
		return new ZodEnum({
			...def,
			checks: [],
			...normalizeParams(params),
			entries: newEntries
		});
	};
});
function _enum(values, params) {
	return new ZodEnum({
		type: "enum",
		entries: Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values,
		...normalizeParams(params)
	});
}
var ZodLiteral = /*@__PURE__*/ $constructor("ZodLiteral", (inst, def) => {
	$ZodLiteral.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
	inst.values = new Set(def.values);
	Object.defineProperty(inst, "value", { get() {
		if (def.values.length > 1) throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
		return def.values[0];
	} });
});
function literal(value, params) {
	return new ZodLiteral({
		type: "literal",
		values: Array.isArray(value) ? value : [value],
		...normalizeParams(params)
	});
}
var ZodTransform = /*@__PURE__*/ $constructor("ZodTransform", (inst, def) => {
	_ensureDefaultMemoizer();
	$ZodTransform.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
	inst._zod.parse = (payload, _ctx) => {
		if (_ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
		payload.addIssue = (issue$1) => {
			if (typeof issue$1 === "string") payload.issues.push(issue(issue$1, payload.value, def));
			else {
				const _issue = issue$1;
				if (_issue.fatal) _issue.continue = false;
				_issue.code ?? (_issue.code = "custom");
				if (!("input" in _issue)) _issue.input = payload.value;
				_issue.inst ?? (_issue.inst = inst);
				payload.issues.push(issue(_issue));
			}
		};
		const output = def.transform(payload.value, payload);
		if (output instanceof Promise) return output.then((output) => {
			payload.value = output;
			return payload;
		});
		payload.value = output;
		return payload;
	};
});
function transform(fn) {
	return new ZodTransform({
		type: "transform",
		transform: fn
	});
}
var ZodOptional = /*@__PURE__*/ $constructor("ZodOptional", (inst, def) => {
	$ZodOptional.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
	return new ZodOptional({
		type: "optional",
		innerType
	});
}
var ZodExactOptional = /*@__PURE__*/ $constructor("ZodExactOptional", (inst, def) => {
	$ZodExactOptional.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
	return new ZodExactOptional({
		type: "optional",
		innerType
	});
}
var ZodNullable = /*@__PURE__*/ $constructor("ZodNullable", (inst, def) => {
	$ZodNullable.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
	return new ZodNullable({
		type: "nullable",
		innerType
	});
}
var ZodDefault = /*@__PURE__*/ $constructor("ZodDefault", (inst, def) => {
	$ZodDefault.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
	inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
	return new ZodDefault({
		type: "default",
		innerType,
		get defaultValue() {
			return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
		}
	});
}
var ZodPrefault = /*@__PURE__*/ $constructor("ZodPrefault", (inst, def) => {
	$ZodPrefault.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
	return new ZodPrefault({
		type: "prefault",
		innerType,
		get defaultValue() {
			return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
		}
	});
}
var ZodNonOptional = /*@__PURE__*/ $constructor("ZodNonOptional", (inst, def) => {
	$ZodNonOptional.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
	return new ZodNonOptional({
		type: "nonoptional",
		innerType,
		...normalizeParams(params)
	});
}
var ZodCatch = /*@__PURE__*/ $constructor("ZodCatch", (inst, def) => {
	$ZodCatch.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
	inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
	return new ZodCatch({
		type: "catch",
		innerType,
		catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
	});
}
var ZodPipe = /*@__PURE__*/ $constructor("ZodPipe", (inst, def) => {
	$ZodPipe.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
	inst.in = def.in;
	inst.out = def.out;
});
function pipe(in_, out) {
	return new ZodPipe({
		type: "pipe",
		in: in_,
		out
	});
}
var ZodReadonly = /*@__PURE__*/ $constructor("ZodReadonly", (inst, def) => {
	$ZodReadonly.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
	inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
	return new ZodReadonly({
		type: "readonly",
		innerType
	});
}
var ZodCustom = /*@__PURE__*/ $constructor("ZodCustom", (inst, def) => {
	$ZodCustom.init(inst, def);
	ZodType.init(inst, def);
	inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
	return /* @__PURE__ */ _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
	return /* @__PURE__ */ _superRefine(fn, params);
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/iso.js
function date(params) {
	return /* @__PURE__ */ _isoDate(ZodISODate, params);
}
var MARK_FIELDS = {
	art: string().max(4096).optional().describe("This extension's own mark, as a complete SVG document inline: the tier an author controls fully. Give it a viewBox and let it fill its own square edge to edge; it is drawn as the tile, not as a glyph on a plate. Kept as readable SVG text (not base64) so a registry reviewer can see what they are publishing, drawn inert so it cannot script the page, and capped at 4 KB. Anything that does not parse as SVG falls back to `logo`, then `icon`, then initials."),
	logo: string().optional().describe("A simple-icons slug, fetched from a CDN: right for standing in for somebody else's product. Add a \"/<hex>\" suffix to force a colour for a mark that vanishes against the surface it lands on. Unreachable in an offline sandbox, so it falls back to `icon`, then to initials."),
	icon: string().optional().describe("A name from the host's own icon set, drawn when no simple-icons slug fits. It ships in the image, follows the theme and costs no request: what actually carries a first-party extension. An unknown name falls back to initials rather than to a hole.")
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/permissions.js
var METHODS = /* @__PURE__ */ new Set([
	"GET",
	"HEAD",
	"POST",
	"PUT",
	"PATCH",
	"DELETE",
	"OPTIONS"
]);
var DOT_SEGMENT = /^(?:\.|%2e){1,2}$/iu;
var segmentProblem = (segment) => {
	if (segment.includes("*") && segment !== "*") return `"${segment}" is not a segment glob: a \`*\` stands alone between slashes and matches one whole segment, so \`**\` and a \`*\` inside a segment are not supported`;
	if (DOT_SEGMENT.test(segment)) return `"${segment}" is not a route segment: the URL resolves it away before any route sees it`;
};
var syntaxProblem = (method, glob) => {
	if (glob === "") return `expected "<METHOD> <path-glob>", e.g. "GET /panels"`;
	if (!METHODS.has(method.toUpperCase())) return `"${method}" is not one of ${[...METHODS].join(", ")}`;
	if (!glob.startsWith("/")) return `the path must start with "/"`;
	if (/[?#\\]/u.test(glob)) return `the path may not hold "?", "#" or "\\": routes are matched on the path alone`;
	return glob.slice(1).split("/").map(segmentProblem).find((found) => found !== void 0);
};
var split = (entry) => {
	const [, method = "", glob = ""] = /^(\S+)\s+(\S+)$/u.exec(entry.trim()) ?? [];
	return {
		method,
		glob
	};
};
var permissionProblem = (entry) => {
	const { method, glob } = split(entry);
	const problem = syntaxProblem(method, glob);
	return problem === void 0 ? void 0 : `invalid permission "${entry}": ${problem}`;
};
var EXTENSION_FIRE_HANDLER = /^[a-z0-9][a-z0-9-]{0,63}$/u;
var declaredReachOf = (permissions) => ({
	events: permissions?.events ?? [],
	work: permissions?.work === true,
	exec: permissions?.exec ?? [],
	fires: permissions?.fires ?? [],
	turn: permissions?.turn ?? [],
	identity: permissions?.identity ?? []
});
declaredReachOf(void 0);
var agentPoint = {
	name: "agent",
	description: "Declare that this checkout is also a Claude Code plugin, so Claude Code turns pick up its skills, agents, hooks and commands. Only Claude Code reads it: give the agent tools with `contributes.tools`, which every runtime gets, and put a skill every runtime should read in a capability card's `skill`. MCP servers in the plugin's `.mcp.json` are deprecated, reach Claude Code alone, and are warned about at load.",
	schema: object({ path: string().optional().describe("Relative to the extension checkout. Absent ⇒ the checkout root.") }).meta({ power: {
		key: "agent",
		sentence: "contributes skills, agents and hooks to the agent's turns"
	} })
};
var automationTemplatesPoint = {
	name: "automationTemplates",
	description: "Starting points this pack offers in the automation composer, a trigger, a prompt written for that trigger's payload, and whatever guard makes it safe to leave on. Declared by whoever knows the service rather than by the composer, so they appear when your pack is installed and disappear with it. Pure prefill: creating one makes an ordinary automation.",
	schema: array(object({
		id: string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/).describe("Prefills the automation name, and is what \"does one of these exist already\" is asked by, so spell it as an id, not as prose."),
		title: string().min(1),
		logo: string().min(1).optional().describe("A simple-icons slug for the card."),
		icon: string().min(1).optional().describe("A name from the host's icon set, drawn when no simple-icons slug fits."),
		requires: array(string().min(1)).optional().describe("Capability providers that make this template work: any one connected is enough (fixing CI rides github or gitlab). Omitted ⇒ nothing to connect, so it is always offered."),
		trigger: object({
			kind: _enum([
				"schedule",
				"once",
				"event",
				"listener",
				"workspace"
			]),
			cron: string().min(1).optional(),
			tz: string().min(1).optional().describe("Which clock the cron's times mean, as a zone name. Absent: the sandbox's own."),
			afterSessions: number().int().positive().optional().describe("Fire only once this many new sessions have run since the last wake."),
			at: number().int().positive().optional(),
			dailyMax: number().int().positive().optional().describe("How many webhook calls a day may wake it."),
			signature: object({
				scheme: string().min(1),
				secret: string().min(1)
			}).optional().describe("Require the sender's signature: its scheme, and the name of the sandbox secret holding the signing secret."),
			provider: string().min(1).optional(),
			channelId: string().min(1).optional(),
			eventType: string().min(1).optional(),
			mentioned: boolean().optional(),
			branch: string().min(1).optional(),
			allowedOrigins: array(string()).optional(),
			event: string().min(1).optional(),
			repo: string().min(1).optional()
		}).describe("What wakes it. Checked against the real trigger schema when the daemon builds the catalogue, so a template can never offer one that would be refused."),
		guard: string().min(1).optional().describe("A condition that must hold before the turn runs: what makes a template safe to leave switched on."),
		source: object({ kind: string().min(1) }).catchall(union([string(), boolean()])).optional().describe("A ready-made check instead of a guard: `{ kind: \"url\", url, select? }`, the sandbox's own, or a kind an enabled extension declares in `watchKinds`, its parameters beside `kind`."),
		fireOn: _enum(["pass", "change"]).optional().describe("Fire on every passing check, or only when what it saw changed."),
		until: _enum(["first-fire"]).optional().describe("Switch it off the first time it fires."),
		target: object({
			kind: _enum([
				"agent",
				"conversation",
				"notify",
				"extension"
			]),
			conversationId: string().min(1).optional(),
			extension: string().min(1).optional(),
			handler: string().min(1).optional()
		}).optional().describe("What a passing check sets off: a new agent (the default), only a notification, or (`extension`) a handler of this extension's own backend, which only this extension can save."),
		holdForSeconds: number().int().positive().optional().describe("Wait this long and coalesce repeats, rather than firing on every event."),
		prompt: string().min(1).describe("The turn this starts. You own the trigger's payload vocabulary, so you own the prompt that reads it."),
		note: string().min(1).optional(),
		setup: string().min(1).optional().describe("What the user must do themselves before this can work."),
		description: string().min(1).optional(),
		offer: _enum(["create", "configure"]).optional().describe("Absent ⇒ it waits in the gallery, where you go once you know what you want. `create` puts a card on the page that makes it, switched off, in one click. `configure` puts one there that opens the dialog prefilled, for a template that cannot work unconfigured. Both are for what a user would never think to go looking for: mark everything as offered and you have rebuilt the gallery with extra steps."),
		chore: boolean().optional().describe("Whether what this makes watches THIS codebase rather than the outside world. Declared rather than read off the trigger: a nightly dependency sweep and a nightly Stripe poll are both schedules.")
	}))
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/bin.js
var binPoint = {
	name: "bin",
	description: "A checkout-relative directory of executables the daemon puts on the agent's PATH every turn, how you ship the agent a command-line tool. The files are the approved code themselves: they ride the pinned checkout, and the daemon only adds the directory to PATH.",
	schema: string().min(1).refine((value) => !value.split("/").includes(".."), { message: "bin must stay inside the checkout" }).meta({ power: {
		key: "bin",
		sentence: "puts its shipped tools on the agent's PATH"
	} })
};
// node_modules/.pnpm/@intentic+base@1.486.0/node_modules/@intentic/base/dist/when.js
var WhenSyntaxError = class extends Error {
	source;
	offset;
	constructor(message, source, offset) {
		super(`${message} (in \`${source}\` at ${offset})`);
		this.source = source;
		this.offset = offset;
		this.name = "WhenSyntaxError";
	}
};
var OPERATORS = [
	"&&",
	"||",
	"==",
	"!=",
	">=",
	"<=",
	">",
	"<",
	"(",
	")",
	"[",
	"]",
	",",
	"!"
];
var KEY_START = /[A-Za-z_]/;
var KEY_BODY = /[A-Za-z0-9_.-]/;
var scan = (source) => {
	const tokens = [];
	let at = 0;
	while (at < source.length) {
		const char = source[at] ?? "";
		if (char.trim() === "") {
			at += 1;
			continue;
		}
		if (char === "'" || char === `"`) {
			const close = source.indexOf(char, at + 1);
			if (close === -1) throw new WhenSyntaxError("unterminated string", source, at);
			tokens.push({
				kind: "literal",
				value: source.slice(at + 1, close),
				at
			});
			at = close + 1;
			continue;
		}
		const operator = OPERATORS.find((candidate) => source.startsWith(candidate, at));
		if (operator !== void 0) {
			tokens.push({
				kind: "punct",
				text: operator,
				at
			});
			at += operator.length;
			continue;
		}
		if (/[0-9]/.test(char)) {
			const digits = /^[0-9]+(\.[0-9]+)?/.exec(source.slice(at))?.[0] ?? "";
			tokens.push({
				kind: "literal",
				value: Number(digits),
				at
			});
			at += digits.length;
			continue;
		}
		if (KEY_START.test(char)) {
			let end = at + 1;
			while (end < source.length && KEY_BODY.test(source[end] ?? "")) end += 1;
			const word = source.slice(at, end);
			if (word === "true" || word === "false") tokens.push({
				kind: "literal",
				value: word === "true",
				at
			});
			else if (word === "in" || word === "not") tokens.push({
				kind: "punct",
				text: word,
				at
			});
			else tokens.push({
				kind: "key",
				text: word,
				at
			});
			at = end;
			continue;
		}
		throw new WhenSyntaxError(`unexpected character ${JSON.stringify(char)}`, source, at);
	}
	return tokens;
};
var Parser = class {
	tokens;
	source;
	index = 0;
	constructor(tokens, source) {
		this.tokens = tokens;
		this.source = source;
	}
	parse() {
		const expression = this.or();
		const trailing = this.tokens[this.index];
		if (trailing !== void 0) throw new WhenSyntaxError("unexpected trailing input", this.source, trailing.at);
		return expression;
	}
	or() {
		const first = this.and();
		if (!this.at("||")) return first;
		const operands = [first];
		while (this.eat("||")) operands.push(this.and());
		return {
			kind: "or",
			operands
		};
	}
	and() {
		const first = this.unary();
		if (!this.at("&&")) return first;
		const operands = [first];
		while (this.eat("&&")) operands.push(this.unary());
		return {
			kind: "and",
			operands
		};
	}
	unary() {
		if (this.eat("!")) return {
			kind: "not",
			operand: this.unary()
		};
		if (this.eat("(")) {
			const inner = this.or();
			this.expect(")");
			return inner;
		}
		const token = this.tokens[this.index];
		if (token?.kind !== "key") throw new WhenSyntaxError("expected a context key", this.source, token?.at ?? this.source.length);
		this.index += 1;
		return this.tail(token.text);
	}
	tail(key) {
		for (const op of [
			"==",
			"!=",
			">=",
			"<=",
			">",
			"<"
		]) if (this.eat(op)) return {
			kind: "compare",
			key,
			op,
			value: this.literal()
		};
		if (this.eat("in")) return {
			kind: "member",
			key,
			values: this.list(),
			negated: false
		};
		if (this.at("not")) {
			this.index += 1;
			this.expect("in");
			return {
				kind: "member",
				key,
				values: this.list(),
				negated: true
			};
		}
		return {
			kind: "has",
			key
		};
	}
	list() {
		this.expect("[");
		const values = [this.literal()];
		while (this.eat(",")) values.push(this.literal());
		this.expect("]");
		return values;
	}
	literal() {
		const token = this.tokens[this.index];
		if (token?.kind !== "literal") throw new WhenSyntaxError("expected a literal value", this.source, token?.at ?? this.source.length);
		this.index += 1;
		return token.value;
	}
	at(punct) {
		const token = this.tokens[this.index];
		return token?.kind === "punct" && token.text === punct;
	}
	eat(punct) {
		if (!this.at(punct)) return false;
		this.index += 1;
		return true;
	}
	expect(punct) {
		if (!this.eat(punct)) throw new WhenSyntaxError(`expected \`${punct}\``, this.source, this.tokens[this.index]?.at ?? this.source.length);
	}
};
var parseWhen = (source) => new Parser(scan(source), source).parse();
var isWhenExpression = (source) => {
	try {
		parseWhen(source);
		return true;
	} catch {
		return false;
	}
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/tools.js
var TOOL_PATH = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/;
var TOOL_NAME = /^[a-zA-Z0-9_-]{1,64}$/;
var toolsPoint = {
	name: "tools",
	description: "Tools for the agent, as an MCP server the daemon mounts into every turn and every runtime (Claude Code, Codex, Cursor, ACP agents). Serve them from your `server` bundle with `api.tools.serve((card) => [...])`, or from a declared process's port. Replaces an agent plugin's `.mcp.json`, which only Claude Code read.",
	schema: object({
		perCard: string().regex(/^[a-z0-9][a-z0-9-]*$/).optional().describe("The id of one of this extension's `cli` capability cards. Every turn granted a card of that kind gets one server named by the card's id, handed that card's settings (secrets included) with each call. Absent ⇒ one server for the extension, named by its `name`, in every turn while the extension is enabled."),
		process: string().regex(/^[a-z0-9][a-z0-9-]*$/).optional().describe("A process from `contributes.processes`, declared with `port: \"auto\"`, that answers MCP over Streamable HTTP at `path` on its port. Absent ⇒ your `server` bundle serves the tools."),
		needs: array(string().regex(/^[a-z0-9][a-z0-9-]*$/)).min(1).optional().describe("What a turn must hold for the server to mount into it, any one of: `browser`, a sandbox browser account (a browser card or an identity); `owner-browser`, one of the owner's own browsers; or the id of one of this extension's own `cli` cards, a card of that kind. For tools that can do nothing without one: a turn holding none never sees them, so their names cost its requests nothing. Absent ⇒ every turn. Not with `perCard`, whose server already mounts only with its card."),
		onDemand: string().min(1).max(200).optional().describe("For tools most turns never call: one line saying what they are for. A Claude Code turn then starts without their schemas and lists them only when its loader, `mcp__reach__<name>`, is called, described by this line; every other runtime mounts them as usual. Absent ⇒ listed from a turn's first request."),
		path: string().regex(TOOL_PATH).optional().describe("Where the MCP endpoint answers, without a leading or trailing slash: on the process's port, or in your backend's own namespace when your `server` bundle speaks MCP itself. Absent with no `process` ⇒ the host serves what `api.tools.serve` returns, which is what you want: the host owns the transport, the deadlines and the card lookup. With `perCard`, a request arrives at `<path>/<card id>`."),
		inbox: object({
			list: string().regex(TOOL_NAME).describe("The tool that lists this extension's findings as text. Called with `owed` (only what asks the owner for something now) and `where` (a repository, a connection or a site), each optional."),
			brief: string().regex(TOOL_NAME).optional().describe("The tool that answers one finding's whole brief, called with `id` as `list` printed it. Absent ⇒ its findings have no brief.")
		}).optional().describe("The server's findings join the one `inbox` server every turn gets instead of mounting on their own (2.81.0): its `findings` tool calls `list` on every such extension, and its `brief` tool calls `brief` with the source named. Every tool of this server stays reachable from the turn's shell (`POST /tools/<name>`), never by the model directly. Not with `perCard`.")
	}).meta({
		effect: "mcp",
		mintsServer: true,
		power: {
			key: "tools${perCard?-${perCard}:}",
			sentence: "gives the agent MCP tools${perCard?, one server for each \"${perCard}\" card:}"
		}
	})
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/capability-broker.js
var BrokerRouteSchema = object({
	upstream: string().min(1).describe("The service's base URL, a template over the fields like `env` (`https://api.github.com`, `${url}`). What is sent to this route's gateway address goes here and nowhere else."),
	env: string().regex(/^[A-Z][A-Z0-9_]*$/).optional().describe("The variable the agent's shell finds this route's gateway address in (`GITHUB_API_URL`), suffixed per instance like `env`. Naming one of `env`'s own variables (`GITLAB_URL`) points it at the gateway instead of the service, so a skill written against it needs no change."),
	headers: record(string(), string()).optional().describe("The headers that carry the credential, templated over the fields (`{\"authorization\": \"Bearer ${token}\"}`). The gateway sets them on every request it forwards, replacing any the agent sent under the same name."),
	basic: object({
		username: string(),
		password: string()
	}).optional().describe("HTTP Basic credentials, templated over the fields, for a service that takes them (git over HTTPS: `x-access-token` and `${token}`)."),
	form: record(string(), string()).optional().describe("Fields the gateway sets in a request's url-encoded form body, templated over the fields, for a service that takes its credential there: an OAuth token exchange's `client_secret` or `refresh_token`. What the exchange answers (a short-lived access token) is the agent's to use; the long-lived secret never is."),
	pathPrefix: string().startsWith("/").optional().describe("A path the gateway puts before the agent's own, templated over the fields, for a service that takes its credential in the path (Telegram's `/bot${token}`)."),
	git: boolean().optional().describe("This upstream serves git over HTTP: the agent's git is pointed at the gateway for it (`url.<gateway>.insteadOf`), so a clone, fetch or push needs no credential in the agent's hands.")
});
var BrokerRuleSchema = object({
	methods: array(string().regex(/^[A-Z]+$/)).optional().describe("The HTTP methods it covers (`DELETE`, `PUT`); absent covers every method."),
	paths: array(string().startsWith("/")).optional().describe("The paths it covers, below the route's upstream: `*` matches one segment, `**` any number of them (`/repos/*/*/hooks/**`). Absent covers every path."),
	action: _enum([
		"allow",
		"ask",
		"deny"
	]).describe("`allow` forwards it, `ask` holds it on a card for the owner, `deny` refuses it."),
	why: string().optional().describe("One line on what the rule protects, shown on the card or in the refusal.")
});
var OutwardActionKeySchema = string().regex(/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/).describe("The action's key below the card's id (`message.send`, `reaction.add`): the sandbox names it `<card id>.<action>`, which is the key the owner's action rules (Guardrails) are written under.");
var ReadsOnlySchema = boolean().optional().describe("This action only reads. It is recorded and held to a rule written for it like any other, but Guardrails does not offer it: a rule there would hold the bot reading its own channel.");
var RequestValueSchema = union([object({ field: string().min(1).describe("A top-level field of the request's JSON, url-encoded or multipart body, else of its query (`channel`, `chat_id`).") }), object({ after: string().min(1).describe("The path segment that follows this one (`channels` reads `123` from `/channels/123/messages`).") })]);
var BrokerActionSchema = object({
	action: OutwardActionKeySchema,
	methods: array(string().regex(/^[A-Z]+$/)).optional().describe("The HTTP methods that perform it; absent is every method."),
	paths: array(string().startsWith("/")).optional().describe("The paths that perform it, below the route's upstream, in the rules' globs: `*` one segment, `**` any number (`/channels/*/messages`). Absent is every path."),
	read: ReadsOnlySchema,
	channel: RequestValueSchema.optional().describe("Where the request names the channel, chat or recipient it acts on, for its Activity row."),
	content: object({ field: string().min(1).describe("A top-level field of the request's body (`text`, `content`).") }).optional().describe("Where the request carries what it says, for its Activity row. A JSON body without that field is recorded whole; a file upload never is.")
});
var CommandValueSchema = object({
	arg: number().int().nonnegative().describe("The argument's position after the command's own words, counted from 0."),
	rest: boolean().optional().describe("Take every argument from there on, joined by spaces (a message typed unquoted).")
});
var CommandActionSchema = object({
	action: OutwardActionKeySchema,
	command: array(string().regex(/^\S+$/)).min(1).describe("The program and the words that select the command (`[\"whatsapp\", \"send\"]`), matched at the start of an invocation."),
	read: ReadsOnlySchema,
	channel: CommandValueSchema.omit({ rest: true }).optional().describe("The argument naming the chat or recipient, for its Activity row."),
	content: CommandValueSchema.optional().describe("The argument carrying what it says, for its Activity row."),
	gatedBy: _enum(["sandbox", "backend"]).optional().describe("Who holds the command to the owner's action rule. `sandbox` (the default): the command guard refuses a command the rule denies or holds before it runs, and the turn records it in Activity once it ends. `backend`: the card's own backend carries the action out and asks the sandbox's outward-action door first (`POST /capabilities/{id}/outward-action`), which decides, records it in Activity and turns a hold into an approvals item the backend performs once a person says yes; the command guard lets the command run, so a held send reaches the door that drafts its approval."),
	unruled: _enum(["allow", "hold"]).optional().describe("What the action comes to while no action rule names it. `allow` (the default) lets it go. `hold` waits for the owner's yes until a rule says otherwise: the command guard refuses it with the way to draft an approval, or, for `gatedBy: \"backend\"`, the outward-action door drafts it. Guardrails shows it as the action's default. Declarations of one action that differ hold it if any says `hold`."),
	selfGated: boolean().optional().describe("Deprecated since 2.52.0: declare `gatedBy: \"backend\"` and `unruled: \"hold\"`, which is how `true` is still read (an `unruled` beside it wins).")
});
var BrokerSchema = object({
	routes: array(BrokerRouteSchema).min(1),
	rules: array(BrokerRuleSchema).optional().describe("What the credential may do, checked in order against each request the gateway forwards; the first rule covering a request decides, and one no rule covers is allowed. The owner's own rules for a card replace these."),
	actions: array(BrokerActionSchema).optional().describe("The outward actions this card's requests perform (send, edit, react), checked in order against each request the gateway sees; the first that covers it names it. The gateway records each request of a card that declares any in Activity (one no action covers as `api.call`) and holds it to the owner's action rules for `<card id>.<action>`.")
});
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/capability-field-shapes.js
var ConnectionRefSchema = object({
	kind: string().regex(/^[a-z][a-z0-9-]*$/).describe("The kind of connection it names: `device`, `exit`, `identity`, `cli`."),
	provider: string().min(1).optional().describe("For a kind several cards share, the card it was added from: a cli card's `provider` (`imap`), a site's `platform`.")
}).describe("Answer this field by picking one of the owner's existing connections of this kind, by name, instead of typing the name. The empty choice is what leaving the field empty means, labelled with `placeholder`; with none of that kind connected, the field says so. The value stored is the connection's name, and the sandbox refuses a name that is not one.");
var KeyRequestSchema = object({
	subject: partialRecord(_enum([
		"C",
		"ST",
		"L",
		"O",
		"OU",
		"CN",
		"emailAddress"
	]), string()).describe("The request's subject, attribute by attribute, as templates over the other fields (`${organization}`). An attribute that comes out empty is left out; letters with diacritics are written without them."),
	request: string().optional().describe("A non-secret `multiline` field the request itself is kept in, so the card shows it again later; the form draws it inside this one rather than as a box of its own.")
}).describe("This secret field holds a private key the sandbox generates and keeps (RSA 2048): the form shows a PKCS#10 certificate signing request for it to copy or download, and the key itself never reaches the browser. For a service that issues a certificate from a request, which the card then takes in another field.");
var ConnectProbeSchema = object({
	connect: _enum([
		"tcp",
		"postgres",
		"mysql",
		"imap"
	]).describe("What to dial. `tcp`: only that something accepts a connection there. `postgres` and `mysql`: sign in to the database (TLS when the server offers it, as their command-line clients do) and name the server's version. `imap`: sign in with LOGIN, over implicit TLS on 993 and STARTTLS where offered elsewhere; with no password it only checks the greeting."),
	host: string().min(1).describe("The host to dial, templated: `${host}`."),
	port: string().min(1).describe("The port, templated: `${port}`."),
	user: string().optional().describe("Who to sign in as, templated."),
	password: string().optional().describe("The password, templated."),
	database: string().optional().describe("The database to open, for `postgres` and `mysql`; the one a success names.")
});
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/channel-facts.js
var PATTERN_MAX = 200;
var POSTING_MAX = 1e3;
var compiles$1 = (source) => {
	try {
		return new RegExp(source, "u") instanceof RegExp;
	} catch {
		return false;
	}
};
var ChannelFactsSchema = object({
	messageLimit: number().int().min(1).max(1e7).optional().describe("The longest one message may be on this platform, in JavaScript string length (UTF-16 code units) unless `messageCount` says otherwise. The approvals inbox counts a post against it, and your own gateway splits a reply there. Absent: no known cap."),
	messageCount: _enum(["weighted"]).optional().describe("How this platform itself counts a message, where that is not string length. `weighted` is X's count: a link is 23 whatever its length, an emoji 2, a letter outside the Latin, Greek and Cyrillic ranges (Chinese, Japanese, Korean) 2. Declaring it says the count is the platform's own, so the approvals queue refuses a yes to a post past the limit instead of only warning of it."),
	longerMessages: object({
		limit: number().int().min(1).max(1e7).describe("The longest one message may be from such an account, counted as `messageLimit` is."),
		when: string().refine(isWhenExpression, { message: "not a valid `when` condition" }).describe("Which accounts: a condition over the connected card's answers, in the field `when`'s grammar (`longPosts == 'on'`).")
	}).optional().describe("A higher limit some accounts have (a paid plan's), for the ones whose card says so. The approvals queue holds a post to the limit of the account it goes out as."),
	publish: object({ target: string().min(1).max(PATTERN_MAX).refine(compiles$1, { message: "publish.target must be a regular expression that compiles" }).describe("The targets your backend can address, as a regular expression a post's whole `target` must match (`^\\\\d{5,}$` for a channel id). A post with another target, or with attachments, goes to an agent turn instead.") }).optional().describe("Your backend publishes this platform's approved posts itself (`api.approvals.publish`), handed over by the approvals queue only after the person's yes was matched and spent, instead of an agent turn driving the logged-in browser. Needs `server`."),
	posting: string().min(1).max(POSTING_MAX).optional().describe("What an agent turn publishing an approved post on this platform should know beyond its skill, said once in the turn's brief: how a reply nests, what a target means here.")
});
var ProcessorsSchema = array(object({
	flow: _enum([
		"team-chat",
		"email-imap",
		"email-smtp",
		"connector"
	]).describe("Which kind of path this is: `team-chat` (people's messages, both ways), `email-imap` (mail read from a server), `email-smtp` (mail sent through one), `connector` (whatever the agent chose to send)."),
	operator: string().min(1).optional().describe("Who runs the service, as its terms name them (`Discord Inc.`). Absent: the office is asked."),
	region: string().min(1).optional().describe("Where the operator says it processes the data (`US`, `EU`, `EU/US`), only where it publishes one."),
	thirdCountry: boolean().optional().describe("True when the operator processes the data outside the European Economic Area, which makes this a transfer to a third country."),
	hosts: array(string().min(1)).optional().describe("Every host data is sent to on this path, beyond the card's `hosts`: a realtime gateway, a file CDN."),
	hostField: string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/).optional().describe("The card's field naming the server this path reaches (an IMAP card's `host`). The path exists only once that field is filled in."),
	when: string().refine(isWhenExpression, { message: "not a valid `when` condition" }).optional().describe("The path exists only while this condition over the card's answers holds, in the field `when`'s grammar (`wakeOnMention == 'on'`): for a path a connection opens only on its owner's yes.")
})).min(1).describe("Where a card of this kind sends people's data, one entry per path out, for the Data protection page and the documents it drafts. Absent: one generic connector path over the card's `hosts`.");
var ListenerCardStatusSchema = object({
	from: literal("listener").describe("The card's status is whatever this extension's listener last reported for it."),
	pairingSteps: string().min(1).max(300).optional().describe("Where a person types the pairing code the listener reports, as the card says it: \"Type this code <pairingSteps>.\"")
}).describe("Take this card's status from your listener's report (`POST /listeners/<provider>/status`, its `connections` and `pairing`), for a card whose settings anyone could type but only the gateway knows whether they work.");
var SleepWatchSchema = object({
	service: _enum(["discord"]).describe("The connection Intentic's servers hold for it while the sandbox sleeps: `discord`, the bot's gateway connection, the only one they speak."),
	credential: string().describe("The secret field holding the credential they hold (a bot token)."),
	consent: string().describe("The switch (`boolean: true`, `hosted: true`, off by default) that is the owner's yes for one connection. Off, or on a sandbox on the owner's own computer, nothing leaves the sandbox. Its label or hint must say exactly what happens.")
}).describe("Lets Intentic's servers hold this card's credential while a hosted sandbox sleeps, to notice what the service delivers only over a live connection and wake the sandbox for it: only for a connection whose owner turned the `consent` switch on, only while an automation listens on this card's provider, and only until the sandbox wakes, when it is deleted. The one exception to credentials staying in the sandbox.");
var sleepWatchProblems = (watch, fields) => {
	const declared = new Map(fields.map((field) => [field.key, field]));
	const problems = [];
	if (declared.get(watch.credential)?.secret !== true) problems.push(`sleepWatch.credential "${watch.credential}" must name a secret field`);
	const consent = declared.get(watch.consent);
	if (consent?.boolean !== true || consent.hosted !== true || (consent.default ?? "off") !== "off") problems.push(`sleepWatch.consent "${watch.consent}" must name a switch (\`boolean: true\`) drawn only on hosted sandboxes (\`hosted: true\`) and off by default`);
	return problems;
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/capabilities.js
var CapabilityFieldSchema = object({
	key: string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/),
	label: string().min(1),
	placeholder: string().optional(),
	secret: boolean().optional().describe("Mask it, and never echo it back."),
	optional: boolean().optional(),
	multiline: boolean().optional(),
	advanced: boolean().optional().describe("Fold this field behind the form's Advanced disclosure: for answers whose default is right for nearly everyone. The disclosure opens by itself while any advanced field holds a non-default value, so an edit never hides live settings."),
	boolean: boolean().optional().describe("Render it as a switch, carrying \"on\"/\"off\". For an opt-in EXTRA rather than a decision: a two-option picker says the same thing but presents a choice the user must make to proceed, sized like the required fields around it. A switch always holds a value, so a field like this never blocks a submit."),
	hint: string().optional().describe("Shown on hover behind an (i) beside the label, never as text under the control: for what the label alone cannot say, a host requirement, when a value takes effect. The card's own `hint` speaks for the whole card; this one is bound to the field it qualifies."),
	hosted: boolean().optional().describe("Show this field only on a sandbox Intentic hosts, never on one on the owner's own computer: for a setting that only means something there, such as the consent a card's `sleepWatch` names. Elsewhere it is not drawn and its answer is ignored."),
	rebuild: boolean().optional().describe("This value only takes effect after the sandbox is rebuilt, because it rides the image overlay. Shown as a chip beside the label: two switches side by side, identical in every visible way, can otherwise cost five seconds or five minutes with no way to tell which."),
	default: string().optional(),
	options: array(object({
		value: string(),
		label: string()
	})).optional().describe("Turns the field into a select."),
	when: string().refine(isWhenExpression, { message: "not a valid `when` condition" }).optional().describe("Only show this field while a condition over the answers already given holds: `auth == 'key'`, `provider in ['ipsec', 'fortinet']`, `!advanced`. Supports `&&`, `||`, `!`, comparisons and `in`."),
	value: string().optional().describe("A fixed value baked into the config rather than asked for: how a card pins its discriminator (platform=\"reddit\", provider=\"stripe\"). Renders as nothing."),
	totp: boolean().optional().describe("This field holds a TOTP seed, the base32 key or otpauth:// URI a service shows when enrolling an authenticator app. Declare it with `secret: true`. Unlike an ordinary secret it never enters the agent's environment: the daemon mints the six-digit codes on demand and only those cross."),
	connection: ConnectionRefSchema.optional(),
	keyValue: boolean().optional().describe("Render it as rows of a name and a value with add and remove, for a block of `KEY=VALUE` lines (an agent's environment). What is stored is those lines, the same text a `multiline` box holds. With `secret: true` the values are masked."),
	keyRequest: KeyRequestSchema.optional(),
	signIn: _enum(["google", "microsoft"]).optional().describe("Fill this field with a sign-in button instead of a text box, and the refresh token lands here for Save to store, with nobody pasting a token. `google`: the platform's own OAuth client runs the consent screen, and the extension's backend trades the token for access tokens through the daemon's `POST /capabilities/{id}/oauth-access`, since the client secret stays on the platform. `microsoft`: the sandbox runs the device-code sign-in the card's `refreshToken.deviceCode` declares, against the card's own app. Only on the secret field the card's `refreshToken` names.")
});
var WhenConditionSchema = string().refine(isWhenExpression, { message: "not a valid `when` condition" });
var PROBE_GRANTS = ["refresh_token", "client_credentials"];
var ProbeSchema = object({
	oauth: object({
		tokenUrl: string().min(1).describe("The token endpoint, templated like `url`. Only Microsoft identity platform hosts are served today."),
		form: record(string(), string()).refine((form) => PROBE_GRANTS.some((grant) => grant === form["grant_type"]), { message: `grant_type must be one of ${PROBE_GRANTS.join(", ")}` }).describe("The grant's form fields, templated like `url`; a field that comes out empty is left out. `grant_type` is `refresh_token` (a delegated sign-in: nothing to test until someone has signed in) or `client_credentials` (an app's own secret, with `scope` naming the resource's `.default`).")
	}).optional().describe("Trade the card's refresh token, or its app's client secret, for an access token before the request, sent as `Authorization: Bearer`. For Microsoft's identity platform the request goes to the Graph cloud paired with the token endpoint's host, whatever host `url` names."),
	url: string().min(1).describe("The URL to call, as a template over the fields: `${field}` substitutes, `${field:uri}` percent-encodes. Same spelling as `env`."),
	method: _enum([
		"GET",
		"POST",
		"HEAD"
	]).optional().describe("Defaults to GET."),
	headers: record(string(), string()).optional().describe("The request headers, templated the same way: `{\"Authorization\": \"Bearer ${token}\"}`."),
	identity: string().optional().describe("A dotted path into the JSON answer naming who the caller is (\"login\", \"user.name\"), so success can say which account answered."),
	ok: string().optional().describe("A dotted path into the JSON answer that must hold `true` for the answer to count (\"ok\"), for a service that answers 200 either way and says in the body whether the call worked. Anything else fails the test, naming the answer's `error` code."),
	insecure: boolean().optional().describe("Accept a self-signed certificate, for a service whose local install ships one (Obsidian's Local REST API).")
});
var ScopeChoiceSchema = object({
	when: WhenConditionSchema.optional(),
	scope: string().min(1)
});
var DeviceCodeSchema = object({
	when: WhenConditionSchema.optional().describe("Only while this condition over the answers holds does the button stand in for the field (`!clientSecret`: an app with a secret of its own brings its own token). Otherwise the field stays a box to paste into."),
	authorizeUrl: string().min(1).describe("The device authorization endpoint, templated like `probe.url`: `https://${authority}/${tenantId:uri}/oauth2/v2.0/devicecode`."),
	tokenUrl: string().min(1).describe("The token endpoint the sandbox polls until the person finishes, templated the same way. Only Microsoft identity platform hosts are served today."),
	clientId: string().min(1).describe("The public client the sign-in runs as, templated: `${clientId}`."),
	scope: union([string().min(1), array(ScopeChoiceSchema).min(1)]).describe("What the sign-in asks for, templated: one string, or a list whose first entry with no `when`, or a `when` that holds, is asked (read permissions alone for a read-only card). On Microsoft's identity platform a scope naming `https://graph.microsoft.com/` is asked of the Graph paired with the token endpoint's cloud.")
});
var CatalogSchema = object({
	name: string().min(1),
	...MARK_FIELDS,
	description: string().min(1).describe("ONE LINE: aim for 60 characters or fewer. The grid clamps it at two lines in a narrow pane, so a paragraph here is a paragraph the reader gets truncated. Everything longer belongs in `hint`."),
	category: string().min(1),
	hint: string().optional().describe("The paragraph, shown under the add form and searched from the catalog, so the words that identify this card to someone hunting for it (\"webauthn\", \"socket mode\") belong here even when the tile cannot show them."),
	guide: object({
		url: string().optional(),
		urlFromField: string().optional(),
		path: string().optional(),
		linkLabel: string().optional(),
		scopes: string().optional(),
		steps: array(string()).optional()
	}).optional().describe("The walkthrough the install dialog renders for getting the credential this card asks for."),
	links: array(object({
		label: string().min(1).describe("What the link says on the connected card: \"Add to your server\"."),
		url: string().min(1).describe("The address, templated over the card's non-secret fields like `env`: `${field}` substitutes, `${field:uri}` percent-encodes. Offered only once every field it names holds a value.")
	})).optional().describe("Links each connected card of this kind offers on its row, for a step taken on the service's own site after connecting (inviting a bot to a server). A template naming a secret field is refused: the editor is never shown one.")
});
var contributionBase = {
	id: string().regex(/^[a-z0-9][a-z0-9-]*$/),
	catalog: CatalogSchema,
	fields: array(CapabilityFieldSchema),
	channel: ChannelFactsSchema.optional().describe("Facts about the platform this card reaches: its one-message limit, whether your backend publishes approved posts there itself and to which targets, and what a publishing turn should know about posting there. A post's `platform` names this card's id."),
	processors: ProcessorsSchema.optional()
};
var capabilitiesPoint = {
	name: "capabilities",
	description: "Capability cards this pack adds to the \"+\" grid: a connected CLI tool, a site the agent acts on as the owner through the shared browser, an operating system pack, a browser family the owner connects their own copy of, or a preset over a core kind. The card and its form are data here; the machinery that acts on them is core, which is why a card may only name one of these five kinds.",
	schema: array(discriminatedUnion("kind", [
		object({
			...contributionBase,
			kind: literal("cli"),
			fields: array(CapabilityFieldSchema).min(1),
			env: record(string().regex(/^[A-Z][A-Z0-9_]*$/), string()).describe("The environment the agent's shell gets, as value templates over the fields: `${field}` substitutes, `${field:uri}` percent-encodes. Each name is suffixed per instance."),
			skill: string().min(1).describe("Checkout-relative SKILL.md teaching the agent this tool. `${id}` in it is replaced with the instance name at apply time."),
			fragment: string().min(1).optional().describe("A Dockerfile fragment holding the client binary this tool needs (psql, mysql, whisper).").meta({ effect: "image" }),
			pack: string().min(1).optional().describe("A sandbox feature pack name (whisper, llamacpp, browser, …) supplying this tool. Preferred over `fragment`: an image that already bakes the pack needs no rebuild, and there is no copy to drift.").meta({ effect: "image" }),
			probe: union([ProbeSchema, ConnectProbeSchema]).optional().describe("One authenticated request that tests this card's settings before they are saved, so a wrong token or an unreachable host is answered on the form rather than by a card that says 'not connected' afterwards. For a service not spoken to over HTTP, `connect` names the protocol the daemon dials it with instead of `url`."),
			refreshToken: object({
				field: string().describe("The secret field the refresh token is kept in."),
				boundTo: array(string()).describe("Fields a token is only good for as filled in at sign-in (tenant, client, cloud, access level); a token arriving after one of them changed is refused."),
				deviceCode: DeviceCodeSchema.optional().describe("How the form signs in on its own (RFC 8628 device authorization), for the field declaring `signIn: \"microsoft\"`: the sandbox asks for a code, shows it with the provider's page, waits for the person there, and fills the field. The CLI's own sign-in stays for the agent.")
			}).optional().describe("This card's credential is a delegated OAuth refresh token the extension's own backend, process or CLI obtains and rotates. They store it through `POST /capabilities/{id}/oauth-token` (a backend or process needs that route in `permissions.daemon`; the CLI is served only where `env` puts the token in the agent's shell anyway) instead of printing it for someone to paste."),
			hosts: array(string().min(1)).optional().describe("The hosts this card's credential is meant for, as templates over the fields like `env` (`api.github.com`, `*.githubusercontent.com`, `${url}`); a value that comes out as a URL counts as its host. The sandbox limits the credential's `{{secret:…}}` reference to them by default, so a use aimed anywhere else asks a person first. The owner can change or lift the list on the Secrets view."),
			broker: BrokerSchema.optional().describe("Route the credential through the sandbox's credential gateway instead of handing it to the agent: per upstream, the variable carrying the gateway's address and how the credential is attached, plus optional method and path rules. Every `env` variable whose template names a secret field then holds an inert placeholder. Declare it on every card whose service is spoken to over HTTP."),
			status: ListenerCardStatusSchema.optional(),
			sleepWatch: SleepWatchSchema.optional(),
			commandActions: array(CommandActionSchema).optional().describe("The outward actions this card's command-line tools perform (`whatsapp send` sends a message), for a tool that reaches its service some other way than the gateway. Each is offered on Guardrails as `<card id>.<action>`. The sandbox refuses a command the owner's rule denies or holds before it runs and records it in Activity once it ends, unless the card's backend carries it out (`gatedBy: \"backend\"`), which then asks the outward-action door instead."),
			mcp: string().regex(TOOL_PATH).optional().describe("Deprecated: declare `contributes.tools` with `perCard` naming this card instead, and serve the tools with `api.tools.serve`. A path in this extension's backend (`server`) answering MCP over Streamable HTTP; every turn granted a card of this kind gets it as a server named by the card's id, each request arriving at `<path>/<card id>`.").meta({
				effect: "mcp",
				mintsServer: true,
				power: {
					key: "capability-tools:${id}",
					sentence: "serves MCP tools to the agent for each \"${catalog.name}\" card"
				}
			})
		}),
		object({
			...contributionBase,
			kind: literal("browser"),
			loginUrl: url().optional().describe("What the sign-in window opens; the profile it persists IS the credential. Optional so one card can be the generic one that asks for the URL on its form instead, but a card must either pin this or declare a field that supplies it, or the window opens on nothing."),
			homeUrl: url().optional().describe("Where that same profile opens once it HAS a session: the owner's own hands on the connected browser. Separate from loginUrl because for some platforms the login lives on another site entirely (YouTube signs in at accounts.google.com)."),
			skill: string().min(1).describe("Checkout-relative SKILL.md teaching the agent this site's actions: rendered once per site, all its connected accounts on one roster (`${accounts}`), the core tool note at `${tools}`.")
		}),
		object({
			...contributionBase,
			kind: literal("device"),
			skill: string().min(1).describe("Checkout-relative SKILL.md teaching the agent that machine's shell.")
		}).meta({ mintsServer: true }),
		object({
			...contributionBase,
			kind: literal("webext"),
			install: url().optional().describe("Where this browser's extension is installed from: its store listing, or a page offering the build."),
			skill: string().min(1).describe("Checkout-relative SKILL.md teaching the agent to drive this browser.")
		}).meta({ mintsServer: true }),
		object({
			...contributionBase,
			kind: literal("phone"),
			install: url().optional().describe("Where this phone's app is installed from: its store listing, or a page offering the build."),
			skill: string().min(1).describe("Checkout-relative SKILL.md teaching the agent to work on this phone.")
		}).meta({ mintsServer: true }),
		object({
			...contributionBase,
			kind: literal("agent"),
			pack: string().min(1).optional().describe("A sandbox feature pack name (pi, opencode, …) holding this agent's CLI, added to the image when this card is added. An image that already bakes the pack needs no rebuild.").meta({ effect: "image" })
		})
	]).superRefine((spec, ctx) => {
		const secrets = new Set(spec.fields.filter((field) => field.secret === true).map((field) => field.key));
		for (const link of spec.catalog.links ?? []) for (const [, key] of link.url.matchAll(/\$\{([a-zA-Z][a-zA-Z0-9]*)(?::uri)?\}/g)) if (key !== void 0 && secrets.has(key)) ctx.addIssue({
			code: "custom",
			message: `catalog.links "${link.label}" names the secret field "${key}", which the editor never holds`
		});
		if (spec.kind !== "cli") return;
		if (spec.refreshToken !== void 0) {
			const declared = new Map(spec.fields.map((field) => [field.key, field]));
			if (declared.get(spec.refreshToken.field)?.secret !== true) ctx.addIssue({
				code: "custom",
				message: `refreshToken.field "${spec.refreshToken.field}" must name a secret field`
			});
			for (const key of spec.refreshToken.boundTo.filter((candidate) => !declared.has(candidate) || candidate === spec.refreshToken?.field)) ctx.addIssue({
				code: "custom",
				message: `refreshToken.boundTo names "${key}", which is not another field of this card`
			});
		}
		for (const field of spec.fields.filter((candidate) => candidate.signIn !== void 0 && candidate.key !== spec.refreshToken?.field)) ctx.addIssue({
			code: "custom",
			message: `signIn on "${field.key}" needs refreshToken.field to name it`
		});
		if (spec.fields.some((field) => field.signIn === "microsoft") && spec.refreshToken?.deviceCode === void 0) ctx.addIssue({
			code: "custom",
			message: `signIn "microsoft" needs refreshToken.deviceCode to say how the sandbox signs in`
		});
		for (const field of spec.fields.filter((candidate) => candidate.totp === true)) if (Object.values(spec.env).some((template) => template.includes(`\${${field.key}}`) || template.includes(`\${${field.key}:uri}`))) ctx.addIssue({
			code: "custom",
			message: `env must not reference the totp field "${field.key}", the daemon mints codes from it instead`
		});
	}).superRefine((spec, ctx) => {
		if (spec.kind === "cli" && spec.sleepWatch !== void 0) for (const message of sleepWatchProblems(spec.sleepWatch, spec.fields)) ctx.addIssue({
			code: "custom",
			message
		});
	}).meta({ power: {
		key: "capability:${id}",
		sentence: "a ${kind} capability card \"${catalog.name}\""
	} }))
};
var commandsPoint = {
	name: "commands",
	description: "Commands this extension may register handlers for, surfaced in the command palette. Title, icon and shortcut all come from here rather than from the registration call, because this is what the owner approved at install.",
	schema: array(object({
		command: string().regex(/^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/),
		title: string().min(1).describe("What the command palette shows. The manifest's value wins over the one passed at registration."),
		category: string().min(1).optional().describe("What the command acts on (\"Deployments\", \"Knowledge\"), drawn ahead of the title as \"Category: Title\" and searched with it. Use the extension's own name so its commands group together; omit it and the command stands alone."),
		icon: string().optional().describe("A name from the host's icon set, drawn beside the title."),
		keybinding: string().regex(/^\S+$/).optional().describe("A global keyboard shortcut, e.g. \"Mod+Shift+K\" — `Mod` is ⌘ on Apple and Ctrl elsewhere. Declared here because a global shortcut is consequential: the owner approves it at install, and the host binds only what was approved.").meta({ power: {
			key: "keybinding:${command}",
			sentence: "the global shortcut ${keybinding} (\"${title}\")"
		} }),
		mac: string().regex(/^\S+$/).optional().describe("The shortcut on a Mac, where it differs from `keybinding`, e.g. \"Mod+Alt+K\" for a `keybinding` of \"Ctrl+Shift+K\". Without one, a Mac uses `keybinding` too. A Mac's text fields answer ⌃A, ⌃E, ⌃K, ⌥←/→ and ⌘←/→ themselves, so the host never binds those from a field whatever is declared.").meta({ power: {
			key: "keybinding-mac:${command}",
			sentence: "the global shortcut ${mac} on a Mac (\"${title}\")"
		} }),
		when: string().refine(isWhenExpression, { message: "not a valid `when` condition" }).optional().describe("When the shortcut applies, as a condition over the shell's context keys, `tabSurface == 'chat'`, `!editableTarget`. Without one the chord is claimed everywhere, including inside a terminal where a bare key belongs to the program running in it. The command palette ignores this: a command is always runnable by name.")
	}).meta({ power: {
		key: "command:${command}",
		sentence: "a palette command \"${title}\""
	} }))
};
var documentsPoint = {
	name: "documents",
	description: "Per-directory documents this extension can offer. Your provider marks the rows in the Workspace tree it has something to say about, and the host opens your component as a tab.",
	schema: array(object({
		id: string().regex(/^[a-z0-9][a-z0-9-]*$/),
		label: string().min(1).describe("The family's name, shown in the install dialog beside your other contributions. Per-row wording stays with the provider, which is the only thing that knows what it found.")
	}).meta({ power: {
		key: "document:${id}",
		sentence: "marks workspace directories (\"${label}\")"
	} }))
};
var environmentPoint = {
	name: "environment",
	description: "A Dockerfile fragment baked into the sandbox image so your tools are actually installed at runtime: a whisper binary, a psql client. The owner approves the composed overlay and rebuilds out of band, so this does not take effect immediately.",
	schema: object({ fragment: string().min(1).refine((value) => !value.split("/").includes(".."), { message: "fragment must stay inside the checkout" }).describe("Checkout-relative path to a file holding ONLY RUN and ENV instructions. FROM and privileged directives are rejected: those stay daemon-owned.") }).meta({
		effect: "image",
		power: {
			key: "environment",
			sentence: "bakes an environment fragment into the sandbox image"
		}
	})
};
var filesPoint = {
	name: "files",
	description: "Which workspace files back your views, so the daemon's file watcher can tell the browser they went stale instead of you polling for it. The agent edits the workspace out of band from every HTTP route, and this push is the only thing that can notice.",
	schema: array(object({
		path: string().min(1).refine((value) => !value.startsWith("/") && !value.split("/").includes(".."), { message: "path must be workspace-root-relative and stay inside the workspace" }).describe("Workspace-root-relative, forward-slash, matched by prefix, so one entry covers an exact file (`.intentic/config/automations.json`), a directory (`.intentic/config/approvals/`, with the trailing slash so it cannot match a sibling file) or a name family (`.intentic/environment.`). Not a glob."),
		invalidates: array(string().min(1)).min(1).describe("The query keys this path makes stale, the first element of your own api.sandbox.key(...) keys. Keep both this and the path as narrow as the view actually needs: a broad prefix costs every connected browser a refetch on every matching write.")
	}).meta({ power: {
		key: "files:${path}",
		sentence: "is told when ${path} changes"
	} }))
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/listener.js
var LISTENER_STRANGERS = [
	"visitor",
	"report",
	"contact"
];
var TriggerFieldContributionSchema = object({
	label: string().min(1),
	placeholder: string().min(1),
	hint: string().min(1).optional().describe("The sentence under the input, for a filter whose empty case is easy to get wrong.")
});
var listenerPoint = {
	name: "listener",
	description: "A realtime event source this extension supplies, so automations can trigger on it. One declaration feeds both halves: the daemon accepts these event types and serves this provider's control surface, and the automation editor derives its source picker, filters and starter prompt from it, so a newly installed listener is configurable without a matching app release.",
	schema: object({
		provider: string().regex(/^[a-z0-9][a-z0-9-]*$/).describe("The slug this source's automation triggers fire on."),
		events: array(object({
			type: string().regex(/^[a-z0-9][a-z0-9_]*$/),
			label: string().min(1),
			catchesUp: literal(true).optional().describe("Set when none of these is lost while nothing listens: the service keeps them, and your gateway, when it starts again, dispatches every one since the last it told (new mail read from a saved cursor). An automation on it may then let the sandbox sleep and wake now and then to look. Absent: the sandbox stays awake to hear them.")
		})).min(1).refine((events) => new Set(events.map((event) => event.type)).size === events.length, { message: "listener event types must be unique" }).describe("The event types this source can fire, with the wording the automation editor offers them under. The daemon accepts no others."),
		strangers: _enum(LISTENER_STRANGERS).meta({ power: {
			key: "listener-strangers:${provider}",
			sentence: "anyone on the internet can wake an agent through its \"${provider}\" listener"
		} }).optional().describe("Set when anyone on the internet can reach this source without the owner adding them (a chat on a public page, a crash reporter), which holds its wakes to the owner's guardrail for work a stranger starts (run under Comfort, held for approval under Secure): `visitor`, someone talking with an assistant; `report`, a stranger's report setting work going; `contact`, a sandbox that is not a contact yet asking to become one. Absent: its senders are people the owner connected, held to the floor for a team chat message."),
		automation: object({
			label: string().min(1),
			mentionLabel: string().min(1).optional().describe("Only for a source whose message events distinguish being addressed. Absent ⇒ the editor offers no mention-only filter, rather than inventing semantics you did not promise."),
			channel: TriggerFieldContributionSchema.describe("The primary narrowing filter, a channel, a room, a repo."),
			branchField: TriggerFieldContributionSchema.optional().describe("A second narrowing axis, for a source whose events carry one: a pipeline's git ref, so a trigger can say \"the branch that ships\" rather than \"every agent's every failure\"."),
			sender: TriggerFieldContributionSchema.optional().describe("How this source names a sender, and where a person finds that id. Declaring it promises that `author.id` is an identity the service vouches for, not a name the sender typed; absent ⇒ the editor offers no sender rules on this source."),
			senderGroup: TriggerFieldContributionSchema.optional().describe("How this source names a sender's group, for a source whose messages carry `author.groups` (a Discord role). Absent ⇒ rules match ids only."),
			starterPrompt: string().min(1).describe("The first prompt a new automation on this source is prefilled with. You own the payload vocabulary, so you own the prompt that explains it.")
		}).describe("How the generic automation editor presents this source: its name, its filters, and the prompt it starts people on.")
	}).meta({ power: {
		key: "listener:${provider}",
		sentence: "a realtime listener provider \"${provider}\""
	} })
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/model-roles.js
var MODEL_ROLE_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
var modelRolesPoint = {
	name: "modelRoles",
	description: "The jobs this extension starts agent runs for, each of which the owner puts on a rung of the model ladder in Sandbox ▸ Agent ▸ Jobs beside the sandbox's own: a run you start through `POST /agent` names its job as `job`, and runs on that rung's model when it names none of its own (an id the sandbox's own table held until 2026-11-26 may ride as `runRole`, which a sandbox from before reads too). Switching the extension off hides its jobs on that page and keeps the owner's choices for them.",
	schema: array(object({
		id: string().max(40).regex(MODEL_ROLE_ID, "a model role's id is lowercase words joined by dashes").describe("The job's id: what the owner's choice of rung is stored under, and what a run this extension starts names as `job` on POST /agent. Keep it once shipped: a stored choice names it. An id the sandbox's own jobs or an earlier extension already use is not taken."),
		label: string().min(1).max(40).describe("What the settings page calls the job, in the owner's words: `Pipeline fixes`."),
		explanation: string().min(1).max(300).describe("One sentence under the label on what starts the job, saying more than the label does: `The agent started by Fix on a failed pipeline.`"),
		icon: string().min(1).optional().describe("A name from the host's icon set for the job's chip. Absent draws a wrench."),
		setup: _enum([
			"low",
			"medium",
			"high"
		]).optional().describe("The rung of the model ladder the job is suggested on: where a sandbox that never placed its jobs runs it, and where the settings page puts it when the owner places it again. What the work needs, not what it costs today. Absent is `medium`.")
	}))
};
var notesPoint = {
	name: "notes",
	description: "A folder of markdown notes agents look up when they need one. The host lists them under Agent > Instructions > Memory with how many conversations opened each, shows a note a turn wrote under its answer, and removes the ones nobody has opened in a long while through the workspace trash, so the folder cannot only grow. A note whose header says `keep: true` stays.",
	schema: object({
		folder: string().min(1).refine((value) => !value.startsWith("/") && !value.split("/").some((segment) => segment === ".." || segment === "." || segment === ""), { message: "folder must be a workspace-root-relative folder with no trailing slash" }).describe("The folder your notes live in, workspace-root-relative and forward-slash (`knowledge`). Every markdown file under it is a note. The host removes notes nobody opens from this folder, and from no other."),
		setting: string().min(1).optional().describe("The key of your own string setting that points at another folder, when you have one. Notes there are listed and counted like yours, and the host never removes one: a folder the owner pointed at is the owner's."),
		reader: string().min(1).optional().describe("The command that prints one note (`kb read`), when you ship one. A run of it counts as opening every note whose path it prints alone on a line, so print the path that way there and nowhere else: a search that lists paths alone would count as opening each.")
	}).meta({ power: {
		key: "notes:${folder}",
		sentence: "keeps notes agents look up in ${folder}/, and has the ones nobody opens removed"
	} })
};
var processesPoint = {
	name: "processes",
	description: "Long-lived background processes the daemon runs for this extension: a gateway holding a connection the daemon must not, a dev server. Managed the same way panel dev servers are, and startable and stoppable from the Extensions tab.",
	schema: array(object({
		name: string().regex(/^[a-z0-9][a-z0-9-]*$/),
		command: string().min(1),
		cwd: string().optional().describe("Relative to the extension checkout. Absent ⇒ the checkout root."),
		port: literal("auto").optional().describe("Assign a free port and inject it as PORT."),
		preview: boolean().optional().describe("Expose the port on a tunnelled preview hostname."),
		autoStart: boolean().optional().describe("Launch it on install and on daemon boot, rather than waiting to be started.")
	}).meta({
		effect: "process",
		power: {
			key: "process:${name}",
			sentence: "a background process \"${name}\"${autoStart? (starts on boot):}"
		}
	}))
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/public-routes.js
var PUBLIC_ROUTE_BODY_MAX = 1048576;
var PUBLIC_ROUTE_BODY_DEFAULT = 65536;
var PUBLIC_ROUTE_DAILY_DEFAULT = 1e3;
var PUBLIC_ROUTE_DAILY_MAX = 1e5;
var PUBLIC_ROUTE_NO_DAILY_MAX = "none";
var PUBLIC_ROUTE_METHODS = [
	"GET",
	"POST",
	"PUT",
	"PATCH",
	"DELETE"
];
var PUBLIC_ROUTE_SIGNATURE_SCHEMES = [
	"github",
	"linear",
	"sentry",
	"stripe",
	"standard-webhooks"
];
var PUBLIC_ROUTE_TURNSTILE_HEADER = "x-intentic-turnstile";
var SEGMENT = /^(?:\*|[a-z0-9][a-z0-9._-]{0,63})$/u;
var SEGMENTS_MAX = 8;
var publicRoutePathProblem = (path) => {
	const segments = path.split("/");
	if (path === "" || segments.length > SEGMENTS_MAX) return `a public route's path is 1 to ${SEGMENTS_MAX} segments joined by "/", with no leading slash`;
	const bad = segments.find((segment) => !SEGMENT.test(segment));
	return bad === void 0 ? void 0 : `"${bad}" is not a segment: a lowercase word (letters, digits, ".", "_", "-"), or a lone "*" for any one segment`;
};
var publicRoutesPoint = {
	name: "publicRoutes",
	description: "Routes anyone on the internet may call without signing in, served at /door/<id>/<path> and handed to your backend's `api.publicRoutes.serve` handler only after the sandbox's own protections passed the call: its size, a per-minute window and a daily ceiling, an automation's allowed origins or its door key, a proof-of-work challenge, a Cloudflare Turnstile token, a provider's signature, the last two checked against secrets you never see. Each is a power the owner approves.",
	schema: array(object({
		path: string().superRefine((path, ctx) => {
			const problem = publicRoutePathProblem(path);
			if (problem !== void 0) ctx.addIssue({
				code: "custom",
				message: problem
			});
		}).describe("Where it answers, under /door/<id>/: segments joined by \"/\", each a lowercase word or a lone `*` for any one segment, e.g. \"hook\", \"*/report\"."),
		methods: array(_enum(PUBLIC_ROUTE_METHODS)).min(1).describe("The methods it answers; anything else is refused before your backend hears of it."),
		automation: literal(true).optional().describe("The path's first `*` names an automation listening on this extension's own listener provider: one that is not there answers 404 and one switched off 409, its `allowedOrigins` are the list `origins` checks, its door key is what `key` admits, and the day's ceiling is counted per automation."),
		origins: _enum(["listed", "any"]).optional().describe("`listed`: a browser's Origin must be on the automation's allowed origins, or the call is refused (403); needs `automation`. `any` or absent: no Origin is checked, as for a provider's webhook."),
		key: literal(true).optional().describe("A caller with no Origin to check (an app, a server) may present the automation's door key instead, as `?key=` or `Authorization: Bearer`; needs `automation` and `origins: \"listed\"`. The key itself never reaches your backend."),
		keyFromBrowsers: literal(true).optional().describe("(2026-11-26) An automation that opts in (its trigger's `keyFromBrowsers`) lets its door key admit a browser whose Origin is not on its list too; needs `key`. The owner opts each automation in, off by default, since a key in a public page is anyone's to copy: the minute's window and the day's ceiling are then what bound it."),
		signature: object({
			scheme: _enum(PUBLIC_ROUTE_SIGNATURE_SCHEMES).describe("Which provider's signing scheme the sender uses."),
			secret: string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/).describe("The name of the sandbox secret holding the signing secret, which the owner sets; its value never reaches your backend.")
		}).optional().describe("Refuse anything not signed by the sender with the named secret (and, for a timestamped scheme, sent within five minutes); a redelivery of a call already taken is answered without reaching your backend."),
		turnstile: object({ secret: string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/).describe("The name of the sandbox secret holding the Cloudflare Turnstile secret key, which the owner sets; its value never reaches your backend.") }).optional().describe(`Refuse a call without a Cloudflare Turnstile token the sandbox verifies with Cloudflare under the named secret: the page renders the widget with its site key (public, yours to serve) and sends the token it gets as \`${PUBLIC_ROUTE_TURNSTILE_HEADER}\`. A token is good once.`),
		proofOfWork: literal(true).optional().describe("Refuse a call without a solved challenge: the caller fetches one at GET /door/<id>/~challenge?caller=<its id> and sends `x-intentic-pow: <salt>:<nonce>` and `x-intentic-pow-caller: <its id>`."),
		rate: number().int().min(1).max(600).optional().describe(`Calls a minute one caller (by address) may make before 429; 30 when absent.`),
		dailyMax: union([number().int().min(1).max(PUBLIC_ROUTE_DAILY_MAX), literal(PUBLIC_ROUTE_NO_DAILY_MAX)]).optional().describe(`Calls a day it takes in all (per automation, for an automation's route) before 429; ${PUBLIC_ROUTE_DAILY_DEFAULT} when absent. \`"none"\` (2026-11-26) counts no day at all, for a route that only serves what a page loads (a script, its settings), so a busy site's page views cannot shut it; only a GET-only route may say it, and its minute's window and size still hold.`),
		bodyMax: number().int().min(0).max(PUBLIC_ROUTE_BODY_MAX).optional().describe(`The largest body it takes, in bytes; ${PUBLIC_ROUTE_BODY_DEFAULT} when absent, at most ${PUBLIC_ROUTE_BODY_MAX}.`),
		wakes: literal(true).meta({ power: {
			key: "wakes:${path}",
			sentence: "a call to /${path} wakes the sandbox while it sleeps, which spends its awake hours"
		} }).optional().describe("(2026-11-27) A call here may wake a sandbox the platform hosts while it sleeps, when it reaches the route at the URL `api.sleep.wakeUrl(path, { automationId })` hands out (a wake secret rides in its query) and an automation on this extension's listener provider is switched on (the one the path names, for an automation's route). The sender is answered 503 with `Retry-After` while the machine boots, so it must retry; one that never retries loses what it sent. Its only `*` is the automation's.")
	}).superRefine((route, ctx) => {
		if (route.origins === "listed" && route.automation !== true) ctx.addIssue({
			code: "custom",
			path: ["origins"],
			message: "`origins: \"listed\"` checks an automation's allowed origins, so it needs `automation: true`"
		});
		if (route.key === true && route.origins !== "listed") ctx.addIssue({
			code: "custom",
			path: ["key"],
			message: "`key` admits a caller in place of a listed Origin, so it needs `origins: \"listed\"`"
		});
		if (route.keyFromBrowsers === true && route.key !== true) ctx.addIssue({
			code: "custom",
			path: ["keyFromBrowsers"],
			message: "`keyFromBrowsers` lets the key stand in for an unlisted browser, so it needs `key: true`"
		});
		if (route.dailyMax === "none" && route.methods.some((method) => method !== "GET")) ctx.addIssue({
			code: "custom",
			path: ["dailyMax"],
			message: "`dailyMax: \"none\"` is for a route that only serves what a page loads, so its methods must be GET alone"
		});
		if (route.automation === true && !route.path.split("/").includes("*")) ctx.addIssue({
			code: "custom",
			path: ["automation"],
			message: "`automation` reads the automation's id from the path's first `*`, which this path has none of"
		});
		if (route.wakes === true && route.path.split("/").filter((segment) => segment === "*").length > (route.automation === true ? 1 : 0)) ctx.addIssue({
			code: "custom",
			path: ["wakes"],
			message: "a route that wakes the sandbox names one path: its only `*` is an automation's, with `automation: true`"
		});
	}).meta({ power: {
		key: "public:${path}",
		sentence: "anyone on the internet can call its backend at ${methods|, } /${path}${signature? when signed with your secret ${signature.secret}:}"
	} })).refine((routes) => new Set(routes.map((route) => route.path)).size === routes.length, { message: "public route paths must be unique" })
};
var settingsPoint = {
	name: "settings",
	description: "Typed settings the host renders into the Settings page for you and persists daemon-side. You never draw the form or store the value; you read it back with api.settings.get.",
	schema: array(object({
		key: string().regex(/^[a-z0-9][a-zA-Z0-9-]*$/),
		type: _enum([
			"boolean",
			"string",
			"number",
			"enum"
		]).describe("Which control the Settings page draws. `enum` reads its choices from `enum`."),
		title: string().min(1),
		description: string().optional().describe("The line under the control."),
		multiline: boolean().optional().describe("A `string` of several lines (one address per line, a list of names): a box of lines under the title. Meaningless otherwise."),
		default: union([
			string(),
			number(),
			boolean()
		]).optional(),
		enum: array(string()).optional().describe("The choices, for type \"enum\". Meaningless otherwise."),
		enumItemLabels: array(string()).optional().describe("What each choice in `enum` is called on the Settings page, by position. A choice without one shows its value."),
		enumDescriptions: array(string()).optional().describe("One line under each choice in `enum`, by position: what picking it means. With these the Settings page lists the choices with their lines instead of a dropdown, so keep `description` for what holds whichever is picked."),
		secret: boolean().optional().describe("Mask the value in the UI and strip it from reads: a set secret round-trips as 'still set', never as its value."),
		env: string().regex(/^[A-Z][A-Z0-9_]*$/).optional().describe("Inject the stored value into the agent's shell environment under this name, every turn. How a credential you hold reaches the agent's command-line tools.").meta({ power: {
			key: "setting-env:${key}",
			sentence: "puts the \"${key}\" setting into the agent's environment as ${env}"
		} })
	}))
};
var sideViewsPoint = {
	name: "sideViews",
	description: "Things this extension can show in the editor's side panel, one input at a time, beside whatever the reader is doing. Each entry reserves an id; the extension supplies the component with api.sideViews.register and opens one with api.sideViews.open, and the host refuses any id this list does not cover.",
	schema: array(object({
		id: string().regex(/^[a-z0-9][a-z0-9-]*$/),
		label: string().min(1).describe("What one of these is called (\"CI run\"), shown in the install dialog and on a tab whose own title could not be read. Each tab's title is the extension's to say for the thing it shows."),
		links: boolean().optional().describe("Allow this side view to take links the chat renders: a link it recognises (its registration's `claim`) opens beside the chat instead of in a new browser tab. Declared because it changes what the reader's click does; leave it out and the host never asks.").meta({ power: {
			key: "side-view-links:${id}",
			sentence: "opens links it recognises as \"${label}\" beside the chat"
		} })
	}).meta({ power: {
		key: "side-view:${id}",
		sentence: "shows \"${label}\" in the side panel"
	} }))
};
var viewersPoint = {
	name: "viewers",
	description: "File formats this extension can render. The host resolves an opened file to your viewer by its extension, fetches the content, and renders your component with it: you keep none of the fetch lifecycle and none of the daemon credentials.",
	schema: array(object({
		id: string().regex(/^[a-z0-9][a-z0-9-]*$/),
		extensions: array(string().regex(/^[a-z0-9]+$/)).min(1).describe("Bare file extensions, no dot: e.g. [\"docx\", \"xlsx\"]."),
		fetch: _enum([
			"text",
			"blob",
			"url",
			"path"
		]).describe("How much of the file the host hands you. `text` for a format that is text (svg, a subtitle track). `blob` for one that must be parsed end to end before any of it shows (a .docx, a spreadsheet), bounded by the daemon's raw-read cap. `url` for anything range-read rather than parsed (audio, video): your component gets a streaming URL to point an element at, never the bytes. `path` for a viewer whose own backend reads and writes the file: you get the workspace path and the scope it is viewed in, plus `readOnly` where the window may not write the file and, in a desktop app's local window, a `text` slot holding the document's text for while your own view can't show it. Emit `dirty` (a boolean) whenever you start or stop holding edits the file doesn't have, so a window closing over them can ask first."),
		edit: boolean().optional().describe("Whether this viewer writes the file back. An editing viewer is chosen over a render-only viewer claiming the same extension, whatever order the two activated in."),
		compare: boolean().optional().describe("Whether this viewer also draws two versions of a file as one, with what changed marked in place: its registration then carries a `compare` component the host renders with `before` and `after` blobs. Only for `fetch: \"blob\"`.")
	}).meta({ power: {
		key: "viewer:${id}",
		sentence: "${edit?opens and edits:opens}${compare? and compares:} .${extensions|, .} files (${fetch})"
	} }))
};
var viewsPoint = {
	name: "views",
	description: "Sidebar elements this extension may register at runtime. Each entry reserves an id and a surface; the extension supplies the component with api.views.register, and the host refuses any registration this list does not cover.",
	schema: array(object({
		id: string().regex(/^[a-z0-9][a-z0-9-]*$/),
		label: string().min(1).describe("The name shown on the tile or tab. The manifest's value wins over the one passed at registration."),
		surface: _enum([
			"rail",
			"directory",
			"sandbox"
		]).describe("Where it appears. `rail` is a tile in the global left rail; `directory` is a panel opened from a repo in the Workspace tree; `sandbox` is a tab on the Sandbox hub, for a view whose subject is the box rather than the work."),
		badge: boolean().optional().describe("Allow this view to say something on its tile: a count, a glyph, or that work is running there. Declared because a badge interrupts from every other screen in the app; leave it out and any badge the extension registers is dropped.").meta({ power: {
			key: "view-badge:${id}",
			sentence: "may badge the \"${label}\" tile from any screen"
		} })
	}).meta({ power: {
		key: "view:${id}",
		sentence: "a ${surface} view \"${label}\""
	} }))
};
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/watch-kinds.js
var WATCH_KIND_ID = /^(?!url$)[a-z][a-z0-9-]{0,63}$/u;
var WATCH_PARAM_KEY = /^(?!kind$)[a-z][a-zA-Z0-9]{0,39}$/u;
var TEXT_MAX = 2e3;
var compiles = (pattern) => {
	try {
		new RegExp(pattern, "u");
		return true;
	} catch {
		return false;
	}
};
var WatchKindFieldSchema = object({
	key: string().regex(WATCH_PARAM_KEY, "a parameter's key is a camelCase word, and not `kind`").describe("The parameter's name as the automation stores it, beside `kind`: what `--with <key>=<value>` sets on the command line."),
	label: string().min(1).max(80).describe("The box's label in the composer."),
	type: _enum(["text", "switch"]).optional().describe("`text` (the default): a line of text, stored as typed. `switch`: on or off, stored as `true` only when on."),
	required: boolean().optional().describe("Whether a source of this kind must carry it. A switch is never required."),
	placeholder: string().min(1).max(200).optional().describe("An example value, shown in the empty box."),
	hint: string().min(1).max(300).optional().describe("One sentence on what it changes, behind the field's (i)."),
	pattern: string().min(1).max(300).refine(compiles, "the pattern does not compile as a regular expression").optional().describe("A regular expression a text value must match, checked when the automation is saved, in the composer and by the command."),
	patternHint: string().min(1).max(120).optional().describe("What a value that matches looks like, said when one does not: `owner/name`."),
	maxLength: number().int().positive().max(TEXT_MAX).optional().describe(`The longest a text value may be. Absent means ${TEXT_MAX} characters.`)
});
var PLACEHOLDER = /\{([a-zA-Z0-9]+)\}/gu;
var sentenceKeys = (sentence) => [...sentence.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/points/index.js
var CONTRIBUTION_POINTS = [
	viewsPoint,
	filesPoint,
	notesPoint,
	viewersPoint,
	documentsPoint,
	sideViewsPoint,
	commandsPoint,
	settingsPoint,
	processesPoint,
	agentPoint,
	environmentPoint,
	capabilitiesPoint,
	listenerPoint,
	automationTemplatesPoint,
	{
		name: "watchKinds",
		description: "Ready-made checks an automation can name instead of a guard command: a package's version, a service's newest release. Your backend answers each check (`api.checks.serve(id, handler)`), and the sandbox runs it on the automation's schedule with no shell and no model, firing only when it passes or when what it saw changed. The composer, the `automations` command and the approval card draw each kind from this declaration. Needs a `server` bundle.",
		schema: array(object({
			id: string().regex(WATCH_KIND_ID, "a watch kind's id is a lowercase word: letters, digits and dashes, and not `url`, the sandbox's own").describe("The kind's id, which an automation's source names as `kind`. Keep it once shipped: a stored automation names it."),
			label: string().min(1).max(40).describe("What the composer's chip says: a few words, like `npm package`."),
			icon: string().min(1).optional().describe("A name from the host's icon set for the chip."),
			logo: string().min(1).optional().describe("A simple-icons slug, drawn where a logo fits better than an icon."),
			description: string().min(1).max(300).describe("One sentence under the chips on what the check looks at and when it passes."),
			sentence: string().min(1).max(200).describe("What one source of this kind watches, in a few words, for the automation's row, its approval card and the wake: `{key}` puts a parameter in, and a `[…]` segment is left out when a parameter it names is absent or off, like `GitHub releases of {repo}[ (prereleases too){prereleases}]`. A switch puts nothing in: it only keeps its segment."),
			fields: array(WatchKindFieldSchema).max(12).describe("Its parameters, in the order the composer draws them."),
			capabilities: array(string().min(1)).optional().describe("Ids of this extension's own capability cards whose credential-gateway addresses each check is handed, as the automation's role reaches them: a GitHub card for a private repository's releases. Never a credential itself.")
		}).superRefine((kind, ctx) => {
			const keys = kind.fields.map((field) => field.key);
			const doubled = keys.find((key, index) => keys.indexOf(key) !== index);
			if (doubled !== void 0) ctx.addIssue({
				code: "custom",
				path: ["fields"],
				message: `the field "${doubled}" is declared twice`
			});
			const unknown = sentenceKeys(kind.sentence).find((key) => !keys.includes(key));
			if (unknown !== void 0) ctx.addIssue({
				code: "custom",
				path: ["sentence"],
				message: `the sentence names "{${unknown}}", which is none of the kind's fields`
			});
			for (const [index, field] of kind.fields.entries()) if (field.type === "switch" && (field.required === true || field.pattern !== void 0 || field.maxLength !== void 0)) ctx.addIssue({
				code: "custom",
				path: ["fields", index],
				message: `a switch is never required and has no pattern or length`
			});
		}).meta({ power: {
			key: "watch-kind:${id}",
			sentence: "its backend checks \"${label}\" watches for the sandbox's automations"
		} }))
	},
	{
		name: "appSources",
		description: "Programs with a window that your backend offers in the Apps view: its catalog, how each would run in the sandbox, what you installed, and installs under way. Your backend answers the view's read and every press on what you offered (`api.apps.serve(handlers)`); the sandbox merges your answer with its own Linux apps and the owner's computers. Needs a `server` bundle.",
		schema: object({
			label: string().min(1).max(40).describe("How the catalog names what you bring, in a few words: \"Windows apps\"."),
			files: array(string().regex(/^\.[a-z0-9]{1,8}$/, "a file type is lowercase with its dot: .exe")).max(12).optional().describe("The kinds of file you install from, lowercase with the dot: [\".exe\", \".msi\"]. Install from a file hands you these. None when absent.")
		}).meta({ power: {
			key: "app-source",
			sentence: "its backend installs and opens \"${label}\" in the Apps view"
		} })
	},
	modelRolesPoint,
	binPoint,
	toolsPoint,
	publicRoutesPoint
];
var contributesSchema = object(Object.fromEntries(CONTRIBUTION_POINTS.map((point) => [point.name, point.schema.describe(point.description).optional()])));
// node_modules/.pnpm/@intentic+extension-manifest@1.486.0/node_modules/@intentic/extension-manifest/dist/manifest.js
var permissionEntry = () => string().superRefine((entry, ctx) => {
	const problem = permissionProblem(entry);
	if (problem !== void 0) ctx.addIssue({
		code: "custom",
		message: problem
	});
});
var AGENT_RUNS_POWER = {
	key: "daemon:POST /agent",
	sentence: "starts agent runs on your models and subscriptions"
};
var DAEMON_ROUTE_SENTENCES = { [AGENT_RUNS_POWER.key]: AGENT_RUNS_POWER.sentence };
var ROUTE_POWER_SENTENCES = {
	sandbox: "its UI calls the sandbox route ${value}",
	daemon: "its backend calls the daemon route ${value}"
};
var ManifestShape = object({
	$schema: string().optional().describe("The authoring schema, for editor completion and validation. Nothing at runtime reads it."),
	publisher: string().regex(/^[a-z0-9][a-z0-9-]*$/),
	name: string().regex(/^[a-z0-9][a-z0-9-]*$/),
	version: string().min(1).describe("Your own semver, display and identity only. The installed code's identity is the pinned commit sha."),
	title: string().min(1).max(60).optional().describe("The name a person knows it by, wherever it is listed: 'Issues & PRs', not 'forge-inbox'. Without one the name is spelled out in words ('forge-inbox' reads 'Forge inbox')."),
	description: string().min(1).max(200).optional().describe("What it does for the reader, in one line under its name: 'Open issues and pull requests from your repositories'. Lists cut it to a tile's width, so lead with what matters and leave out the name."),
	category: string().min(1).optional().describe("Which section of the Extensions tab this sits under: a grouping by what it is FOR, which cannot be derived from what it contributes. A section this app has never heard of lands in 'Other' rather than failing to install."),
	...MARK_FIELDS,
	engines: object({ intentic: string().min(1) }).describe("A semver range over the host's extension API version, checked before your code is activated."),
	entry: string().min(1).refine((value) => !value.split("/").includes(".."), { message: "entry must stay inside the checkout" }).meta({ power: {
		key: "entry",
		sentence: "runs a UI bundle in your browser"
	} }).optional().describe("Repo-relative path of your prebuilt single-file ESM bundle, built with `vue` and `@intentic/extension-api` as externals. Absent ⇒ an extension with no UI."),
	server: string().min(1).refine((value) => !value.split("/").includes(".."), { message: "server must stay inside the checkout" }).meta({ power: {
		key: "server",
		sentence: "runs a backend bundle inside the daemon's extension host"
	} }).optional().describe("Repo-relative path of your prebuilt single-file node ESM server bundle, exporting `activateServer`. Served under your own route namespace, which the daemon proxies. Nothing is provided at runtime but node builtins, so bundle everything else in. Absent ⇒ no backend."),
	permissions: object({
		sandbox: array(permissionEntry().meta({ power: {
			key: "sandbox:${value}",
			sentence: ROUTE_POWER_SENTENCES.sandbox
		} })).optional().describe("Daemon routes your UI half may call. Your own backend namespace needs no entry: its backend is your own code."),
		daemon: array(permissionEntry().meta({ power: {
			key: "daemon:${value}",
			sentence: ROUTE_POWER_SENTENCES.daemon,
			sentences: DAEMON_ROUTE_SENTENCES
		} })).optional().describe("Daemon routes your SERVER half may call. Separate from `sandbox` because the two halves run as different principals: the UI as the owner's session, the backend as a minted per-extension token, so a grant to one must never quietly widen the other."),
		events: array(union([
			literal("run").meta({ power: {
				key: "events:run",
				sentence: "its backend hears when a conversation it started finishes a turn"
			} }),
			literal("activity").meta({ power: {
				key: "events:activity",
				sentence: "its backend hears whether any agent turn is running in the sandbox"
			} }),
			literal("ci").meta({ power: {
				key: "events:ci",
				sentence: "its backend hears every CI run and job the workspace's forges report"
			} }),
			literal("devices").meta({ power: {
				key: "events:devices",
				sentence: "its backend hears which of the owner's computers are connected, as each comes and goes"
			} })
		])).optional().describe("Events your backend hears through `api.events` beyond its settings and the workspace's changes: `run`, a turn ending in a conversation it started through POST /agent with its own token; `activity`, whether any agent turn is running in the sandbox; `ci`, each run and job the workspace's GitHub and GitLab forges report as it is heard (the CI feed); `devices`, which of the owner's computers hold a connection to the sandbox, told as the stream opens and again each time one comes or goes."),
		work: boolean().meta({ power: {
			key: "work",
			sentence: "its backend keeps the sandbox awake, and a restart waiting, while it holds work in flight, and wakes it for work it promised"
		} }).optional().describe("Whether your backend may hold work in flight with `api.work.hold(label)`: while held, the sandbox stays awake and an update or restart waits for it, as for an agent's turn. Also whether it may promise work for a moment with `api.work.at(at, label, run)`, which a sandbox that sleeps is started again for."),
		exec: array(union([literal("command").meta({ power: {
			key: "exec:command",
			sentence: "its backend runs commands, admitted like an agent's"
		} }), literal("toolchain").meta({ power: {
			key: "exec:toolchain",
			sentence: "its backend runs heavy tools, queued with the sandbox's builds and tests"
		} })])).optional().describe("The workload classes `api.exec` may run a command under: `command`, admitted and ranked as an agent's shell command; `toolchain`, a heavy tool (a build, a test run, an analyser), which also takes turns in the sandbox's heavy-command queue."),
		fires: array(string().regex(EXTENSION_FIRE_HANDLER, "a handler is a lowercase word: letters, digits and dashes").meta({ power: {
			key: "fires:${value}",
			sentence: "the sandbox's automations wake its backend's \"${value}\" handler"
		} })).optional().describe("Handlers an automation may fire in your backend (`api.automations.onFire(name, handler)`): an automation whose target is `{ kind: \"extension\" }` names this extension and one of these, and fires it on its trigger under the scheduler's admission, holds and journal, without an agent."),
		turn: array(union([
			literal("browser").meta({ power: {
				key: "turn:browser",
				sentence: "its agent tools drive the sandbox's signed-in browsers, for the accounts the calling turn holds and on those accounts' own sites"
			} }),
			literal("owner-browser").meta({ power: {
				key: "turn:owner-browser",
				sentence: "its agent tools use the owner's own browser when the calling turn holds it"
			} }),
			literal("jobs").meta({ power: {
				key: "turn:jobs",
				sentence: "its agent tools start background jobs in the calling conversation"
			} })
		])).optional().describe("What your agent tools (`contributes.tools`, served by `api.tools.serve`) may do with the grants of the turn that calls them: `browser`, drive the sandbox's signed-in browser of an account the turn holds, on that account's own sites (`api.browser.call`); `owner-browser`, call the owner's own browser the turn holds (`api.ownerBrowser.call`); `jobs`, start a background job in the calling conversation that the agent collects with `wait` (`api.jobs.start`). Never more than the turn holds."),
		identity: array(literal("sign").meta({ power: {
			key: "identity:sign",
			sentence: "its backend signs records as this sandbox, which anyone can verify with the sandbox's public key"
		} })).optional().describe("What your backend may do as this sandbox's identity: `sign`, have the daemon sign a JSON record as this sandbox (`api.identity.sign(purpose, payload)`), under a domain naming your extension and the record's purpose, which anyone verifies with the sandbox's published keys. The key never reaches your code.")
	}).optional().describe("How far this extension may reach into the daemon, as \"<METHOD> <path-glob>\" entries where `*` matches one path segment: e.g. \"GET /panels\", \"POST /panels/*/start\". The install dialog shows these, the host refuses anything undeclared, and the usage ledger records which were actually earned."),
	contributes: contributesSchema.optional()
});
var refuse$1 = (ctx, path, message) => ctx.addIssue({
	code: "custom",
	path: ["contributes", ...path],
	message
});
var doubledId = (entries) => entries?.find((entry, index) => entries.findIndex((other) => other.id === entry.id) !== index)?.id;
var servedChecks = (manifest, ctx) => {
	const kinds = manifest.contributes?.watchKinds ?? [];
	if (kinds.length > 0 && manifest.server === void 0) refuse$1(ctx, ["watchKinds"], "watch kinds need a `server` bundle to answer their checks");
	const cards = new Set((manifest.contributes?.capabilities ?? []).map((card) => card.id));
	for (const [index, kind] of kinds.entries()) {
		const foreign = (kind.capabilities ?? []).find((card) => !cards.has(card));
		if (foreign !== void 0) refuse$1(ctx, [
			"watchKinds",
			index,
			"capabilities"
		], `"${foreign}" is not one of this extension's own capability cards`);
	}
	const doubled = doubledId(kinds);
	if (doubled !== void 0) refuse$1(ctx, ["watchKinds"], `the watch kind "${doubled}" is declared twice`);
};
var servedApps = (manifest, ctx) => {
	if (manifest.contributes?.appSources !== void 0 && manifest.server === void 0) refuse$1(ctx, ["appSources"], "an app source needs a `server` bundle to answer the Apps view");
};
var declaredRoles = (manifest, ctx) => {
	const doubled = doubledId(manifest.contributes?.modelRoles);
	if (doubled !== void 0) refuse$1(ctx, ["modelRoles"], `the model role "${doubled}" is declared twice`);
};
var servedPublicRoutes = (manifest, ctx) => {
	const routes = manifest.contributes?.publicRoutes ?? [];
	if (routes.length > 0 && manifest.server === void 0) refuse$1(ctx, ["publicRoutes"], "public routes need a `server` bundle to answer them");
	for (const [index, route] of routes.entries()) if (route.automation === true && manifest.contributes?.listener === void 0) refuse$1(ctx, [
		"publicRoutes",
		index,
		"automation"
	], "a route scoped to an automation reads it from this extension's own `contributes.listener`, which it does not declare");
};
var notesFolderSetting = (manifest, ctx) => {
	const key = manifest.contributes?.notes?.setting;
	if (key !== void 0 && manifest.contributes?.settings?.find((setting) => setting.key === key)?.type !== "string") refuse$1(ctx, ["notes", "setting"], `"${key}" is not one of this extension's own string settings`);
};
var servedTools = (manifest, ctx) => {
	const contributes = manifest.contributes;
	const tools = contributes?.tools;
	const cards = contributes?.capabilities ?? [];
	for (const card of cards) if (card.kind === "cli" && card.mcp !== void 0 && manifest.server === void 0) refuse$1(ctx, ["capabilities"], `card "${card.id}" declares \`mcp\`, which only a \`server\` bundle can answer`);
	servedChecks(manifest, ctx);
	servedApps(manifest, ctx);
	declaredRoles(manifest, ctx);
	servedPublicRoutes(manifest, ctx);
	notesFolderSetting(manifest, ctx);
	if (tools === void 0) return;
	if (tools.process !== void 0) {
		if ((contributes?.processes?.find((entry) => entry.name === tools.process))?.port !== "auto") refuse$1(ctx, ["tools", "process"], `tools.process must name a process in contributes.processes declared with port: "auto"`);
		if (tools.path === void 0) refuse$1(ctx, ["tools", "path"], "tools served by a process need the path its MCP endpoint answers at");
	} else if (manifest.server === void 0) refuse$1(ctx, ["tools"], "tools need a `server` bundle to serve them, or a `process` that does");
	if (tools.perCard !== void 0 && !cards.some((card) => card.kind === "cli" && card.id === tools.perCard)) refuse$1(ctx, ["tools", "perCard"], `tools.perCard must name one of this extension's cli cards`);
	neededHoldings(manifest, ctx);
};
var neededHoldings = (manifest, ctx) => {
	const tools = manifest.contributes?.tools;
	const needs = tools?.needs ?? [];
	if (needs.length > 0 && tools?.perCard !== void 0) refuse$1(ctx, ["tools", "needs"], "tools.needs is for a server with no card: a perCard server mounts only with its card already");
	if (tools?.inbox !== void 0 && tools.perCard !== void 0) refuse$1(ctx, ["tools", "inbox"], "tools.inbox is for a server with no card: the inbox joins an extension's findings, not a card's");
	const cards = new Set((manifest.contributes?.capabilities ?? []).filter((card) => card.kind === "cli").map((card) => card.id));
	const turn = new Set(manifest.permissions?.turn ?? []);
	for (const [index, need] of needs.entries()) {
		const browser = need === "browser" || need === "owner-browser";
		if (browser ? !turn.has(need) : !cards.has(need)) refuse$1(ctx, [
			"tools",
			"needs",
			index
		], browser ? `tools.needs names "${need}", which permissions.turn must declare for the tools to use it` : `tools.needs entry "${need}" is neither browser, owner-browser nor one of this extension's cli cards`);
	}
};
ManifestShape.superRefine(servedTools);
new Map(Object.entries(DAEMON_ROUTE_SENTENCES));
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/schemas/internal.js
var entryId = string().min(1).max(60).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
string().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/).max(200);
_enum(["on", "off"]).default("off");
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/models/model-roles.js
var ModelRoleKindSchema = _enum(["helper", "run"]);
var PRESET_SETUPS = [
	"low",
	"medium",
	"high"
];
var DECIDES = ["decisions", "text"];
var CORE_MODEL_ROLES = [
	{
		id: "commit-message",
		label: "Commit messages",
		blurb: "The subject written when an agent's work lands, and the release note under it.",
		kind: "helper",
		icon: "file-edit",
		setup: "low"
	},
	{
		id: "session-title",
		label: "Conversation titles",
		blurb: "The name a conversation wears on the board, written a second into its first turn.",
		kind: "helper",
		icon: "pencil",
		setup: "low"
	},
	{
		id: "safety-judge",
		label: "Safety judge",
		blurb: "Which model reads your safety policy before a flagged command runs.",
		kind: "helper",
		icon: "shield",
		setup: "medium"
	},
	{
		id: "loop-verdict",
		label: "Loop verdicts",
		blurb: "Whether a loop's iteration met the goal, or the loop goes round again.",
		kind: "helper",
		icon: "check-square",
		setup: "medium",
		accepts: DECIDES
	},
	{
		id: "handoff-summary",
		label: "Hand-off summaries",
		blurb: "The summary a fresh session opens with when you choose to summarise a long conversation that hit a usage limit, instead of re-reading it all.",
		kind: "helper",
		icon: "align-left",
		setup: "low"
	},
	{
		id: "spoken-reply",
		label: "Spoken replies",
		blurb: "The few sentences you hear when you talk to the agent hands-free: what it did and what it needs from you, while the full reply stays on screen.",
		kind: "helper",
		icon: "volume-up",
		setup: "low"
	},
	{
		id: "left-open",
		label: "Left-open work",
		blurb: "Reads what a finished reply asks you and what it says it left undone, so a question waits on its card and not at the end of a long reply.",
		kind: "helper",
		icon: "list-check",
		setup: "low"
	},
	{
		id: "model-router",
		label: "New chat routing",
		blurb: "Which model reads a new chat's first message and picks what it opens on: the model, effort and account, and the role.",
		kind: "helper",
		icon: "sparkles",
		setup: "low",
		accepts: DECIDES
	},
	{
		id: "subagent-sizing",
		label: "Subagent sizing",
		blurb: "Whether a subagent's task reads as heavy (builds, tests) or light, when a runner's last free slots should go to the heavier work.",
		kind: "helper",
		icon: "server",
		setup: "low",
		accepts: DECIDES
	},
	{
		id: "image",
		label: "Images",
		blurb: "The model that draws a picture when an agent asks for one: GPT through Codex, or an image model from OpenRouter or another connection.",
		kind: "helper",
		icon: "image",
		setup: "medium",
		accepts: ["image"]
	},
	{
		id: "workflow-fix",
		label: "Fixes",
		blurb: "The agent started by Fix with agent on a failed sync, push, commit, run, build or app, and the one the sandbox starts by itself on a backup it could not send.",
		kind: "run",
		icon: "wrench",
		setup: "high"
	},
	{
		id: "approval-queue",
		label: "Approvals queue",
		blurb: "The turn that publishes or acts on what you approved.",
		kind: "run",
		icon: "check-circle",
		setup: "medium"
	},
	{
		id: "extension-review",
		label: "Extension update reviews",
		blurb: "The agent that reads an extension update before it is applied.",
		kind: "run",
		icon: "box",
		setup: "medium"
	},
	{
		id: "loop-iteration",
		label: "Loop iterations",
		blurb: "Each round of a loop working towards its goal.",
		kind: "run",
		icon: "repeat",
		setup: "high"
	}
];
new Set(CORE_MODEL_ROLES.map((role) => role.id));
var coreModelRole = (id) => CORE_MODEL_ROLES.find((role) => role.id === id);
var ModelRoleSchema = string().max(40).regex(MODEL_ROLE_ID, "a job's id is lowercase words joined by dashes").describe("A job's id: one of the sandbox's own (`commit-message`, `loop-iteration`) or one an enabled extension declares (`pipeline-fix`).");
var ModelRoleEntrySchema = object({
	id: ModelRoleSchema,
	label: string().min(1).describe("What the settings page calls the job."),
	blurb: string().min(1).describe("One sentence on what starts it, beyond the label."),
	kind: ModelRoleKindSchema.describe("`helper`: a one-shot call the sandbox makes. `run`: a whole session."),
	icon: string().min(1).describe("A name from the host's icon set."),
	setup: _enum(PRESET_SETUPS).describe("The preset it runs on until it is placed, and where it goes when placed again."),
	extension: string().min(1).optional().describe("The extension that declares it (`publisher.name`); absent on the sandbox's own jobs."),
	accepts: array(string()).optional().describe("The kinds of model that can do it, in the words of a model's `produces`; absent is a model that writes text."),
	enabled: boolean().describe("False while the extension that declares it is switched off: its job is not shown, and the owner's choice for it is kept."),
	on: string().optional().describe("The setup it runs on now: `low`, `medium`, `high`, or one you made. Absent while it is on none, where a session a person starts opens on their chat's model and nothing starts it unasked.")
});
var WornRoleSchema = object({
	id: ModelRoleSchema.describe("The role's job, `role-<id>`: what its setup is stored under in `roleSetups`."),
	role: entryId.describe("The role."),
	label: string().min(1).describe("What the role is called."),
	brief: string().optional().describe("What the role is for, in its own one line."),
	on: string().optional().describe("The setup its conversations open on now: `low`, `medium`, `high`, or one you made. Absent while it is on none, where they run on the model of the chat or the job the role is worn in.")
});
object({
	roles: array(ModelRoleEntrySchema).describe("The sandbox's own jobs, then each installed extension's, in the settings page's order."),
	worn: array(WornRoleSchema).optional().describe("The roles a conversation can wear that you may see, each a job of its own. Absent from a sandbox older than roles on setups, where a role runs on the models its card lists.")
});
object({
	job: ModelRoleSchema.describe("The calling extension's job to arrange."),
	beside: ModelRoleSchema.optional().describe("Another job of the same extension: `job` goes on the setup that one is on now, or on none where that one is on none. Left out, `job` is taken off every setup.")
});
object({ on: string().optional().describe("The setup the job is on after the call; absent while it is on none.") });
var EXTENSION_ROLES_BEFORE_CONTRIBUTIONS = [
	{
		id: "pipeline-fix",
		label: "Pipeline fixes",
		blurb: "The agent started by Fix on a failed pipeline.",
		kind: "run",
		icon: "wave-pulse",
		setup: "high",
		extension: "intentic.pipelines"
	},
	{
		id: "deployment-fix",
		label: "Deployment fixes",
		blurb: "The agent started by Fix on a deployment that is down.",
		kind: "run",
		icon: "server",
		setup: "high",
		extension: "intentic.deployments"
	},
	{
		id: "maintenance-chore",
		label: "Maintenance chores",
		blurb: "A chore run started from the Maintenance board.",
		kind: "run",
		icon: "wrench",
		setup: "medium",
		extension: "intentic.maintenance"
	},
	{
		id: "refactor-run",
		label: "Refactors",
		blurb: "Kept so settings saved before the Health tab was removed still read; nothing starts a refactor run now.",
		kind: "run",
		icon: "hammer",
		setup: "high",
		extension: void 0
	},
	{
		id: "documentation-run",
		label: "Documentation runs",
		blurb: "A pass over a repo's own documentation.",
		kind: "run",
		icon: "book",
		setup: "medium",
		extension: "intentic.documentation"
	},
	{
		id: "acceptance-run",
		label: "Acceptance runs",
		blurb: "One session per story in an acceptance fan-out.",
		kind: "run",
		icon: "list-check",
		setup: "high",
		extension: "intentic.acceptance"
	}
];
var ORDER_BEFORE_CONTRIBUTIONS = [
	"commit-message",
	"session-title",
	"safety-judge",
	"loop-verdict",
	"handoff-summary",
	"spoken-reply",
	"model-router",
	"subagent-sizing",
	"pipeline-fix",
	"deployment-fix",
	"workflow-fix",
	"maintenance-chore",
	"refactor-run",
	"documentation-run",
	"acceptance-run",
	"approval-queue",
	"extension-review",
	"loop-iteration"
];
_enum(ORDER_BEFORE_CONTRIBUTIONS);
ORDER_BEFORE_CONTRIBUTIONS.map((id) => {
	const spec = coreModelRole(id) ?? EXTENSION_ROLES_BEFORE_CONTRIBUTIONS.find((role) => role.id === id);
	if (spec === void 0) throw new Error(`model-roles: "${id}" is in neither table`);
	return spec;
});
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/schemas/agent-run-pick.js
var AgentHarnessSchema = _enum([
	"native",
	"claude-code",
	"codex",
	"opencode",
	"pi",
	"muse",
	"vendor"
]);
var AgentRunPickSchema = object({
	agent: string().min(1).describe("Which provider."),
	model: string().min(1).describe("Which of its models. Both or neither, because a model name only means anything to the provider that serves it."),
	account: string().optional().describe("Which connected account of that provider pays, by its daemon-minted id. Leave it out to take whichever account can serve with the most room."),
	harness: AgentHarnessSchema.optional().describe("Which agentic loop runs it. Leave it out to use the provider's own."),
	effort: string().optional().describe("How hard that model should think, where it offers a choice. Leave it out to take the model's own default."),
	thinking: boolean().optional().describe("Whether this model reasons before it answers, where that is a choice it offers."),
	fast: boolean().optional().describe("Ask for this model's work at a higher rate for a higher price. A request rather than a promise.")
}).optional();
var AppPlaceSchema = string().regex(/^(?:sandbox|device:[A-Za-z0-9][A-Za-z0-9._-]{0,127})$/);
var SANDBOX_PLACE = "sandbox";
var AppOsSchema = _enum([
	"linux",
	"windows",
	"macos"
]);
var AppPlaceBlockSchema = _enum([
	"offline",
	"agentTooOld",
	"switchOff"
]);
var AppPlaceInfoSchema = object({
	place: AppPlaceSchema,
	label: string().min(1),
	os: AppOsSchema,
	online: boolean(),
	block: AppPlaceBlockSchema.optional()
});
var AppListingIdSchema = string().regex(/^[a-z0-9][a-z0-9.+-]{0,63}$/);
var AppBuildSchema = _enum([
	"linux",
	"windows",
	"macos"
]);
var AppCategorySchema = _enum([
	"chat",
	"office",
	"design",
	"media",
	"tools",
	"games",
	"other"
]);
var AppMarkSchema = object({
	slug: string().regex(/^[a-z0-9]+$/).optional(),
	color: string().regex(/^#[0-9a-fA-F]{6}$/),
	image: string().regex(/^data:image\/(?:png|svg\+xml);base64,/).optional(),
	dark: boolean().optional()
});
var AppPackagesSchema = object({
	debian: string().optional(),
	flatpak: string().optional(),
	winget: string().optional(),
	brew: string().optional()
});
var AppListingSchema = object({
	id: AppListingIdSchema,
	name: string().min(1),
	summary: string().min(1).max(80),
	category: AppCategorySchema,
	publisher: string().optional(),
	homepage: url({ protocol: /^https$/ }).optional(),
	mark: AppMarkSchema,
	builds: array(AppBuildSchema).min(1),
	packages: AppPackagesSchema.default({})
});
var AppVerdictSchema = _enum([
	"works",
	"issues",
	"untested",
	"blocked"
]);
var AppLiftSchema = discriminatedUnion("kind", [object({
	kind: literal("environment"),
	adds: string().min(1)
}), object({
	kind: literal("capability"),
	what: _enum([
		"gpu",
		"kvm",
		"docker"
	])
})]);
var AppFactSchema = object({
	label: string().min(1).max(40),
	state: _enum([
		"works",
		"broken",
		"untested"
	])
});
var AppSourceIdSchema = string().regex(/^(?:debian|device|[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9-]*)$/);
var AppFitSchema = object({
	listing: AppListingIdSchema,
	place: AppPlaceSchema,
	source: AppSourceIdSchema,
	build: AppBuildSchema,
	how: string().min(1).max(80),
	verdict: AppVerdictSchema,
	note: string().max(200).optional(),
	lift: AppLiftSchema.optional(),
	facts: array(AppFactSchema).max(8).default([]),
	downloadBytes: number().int().nonnegative().optional(),
	checked: object({
		at: string().min(1),
		on: string().min(1)
	}).optional(),
	shots: array(string()).max(4).default([]),
	recommended: boolean().default(true)
});
var AppOpensSchema = _enum([
	"browsers",
	"screen",
	"device"
]);
var AppKeySchema = string().regex(/^(?:debian|device|[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9-]*):[A-Za-z0-9][A-Za-z0-9._@:+-]{0,199}$/);
var AppCommandSchema = object({
	id: string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "lowercase letters, digits and -"),
	label: string().min(1).max(60)
});
var InstalledAppSchema = object({
	key: AppKeySchema,
	place: AppPlaceSchema,
	source: AppSourceIdSchema,
	listing: AppListingIdSchema.optional(),
	build: AppBuildSchema,
	name: string().min(1),
	mark: AppMarkSchema,
	running: boolean(),
	opens: AppOpensSchema,
	version: string().optional(),
	sizeBytes: number().int().nonnegative().optional(),
	problem: string().max(300).optional(),
	removable: boolean(),
	stoppable: boolean().optional(),
	commands: array(AppCommandSchema).max(12).optional()
});
var AppJobPhaseSchema = _enum([
	"queued",
	"download",
	"setup",
	"install",
	"waiting",
	"done",
	"failed",
	"cancelled"
]);
var AppJobIdSchema = string().min(1).max(200).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
var AppJobSchema = object({
	id: AppJobIdSchema,
	op: _enum(["install", "remove"]),
	place: AppPlaceSchema,
	source: AppSourceIdSchema,
	listing: AppListingIdSchema.optional(),
	key: AppKeySchema.optional(),
	name: string().min(1),
	mark: AppMarkSchema,
	phase: AppJobPhaseSchema,
	progress: object({
		done: number().nonnegative(),
		total: number().positive().optional()
	}).optional(),
	detail: string().max(120).optional(),
	window: string().max(200).optional(),
	error: string().max(500).optional(),
	fixable: boolean().default(false),
	startedAt: string(),
	updatedAt: string()
});
var AppSourceStatusSchema = object({
	source: AppSourceIdSchema,
	label: string().min(1),
	files: array(string().regex(/^\.[a-z0-9]{1,8}$/)).default([]),
	fixJob: ModelRoleSchema.optional(),
	problem: string().max(300).optional()
});
var AppSourceAnswerSchema = object({
	listings: array(AppListingSchema).default([]),
	fits: array(AppFitSchema).default([]),
	installed: array(InstalledAppSchema).default([]),
	jobs: array(AppJobSchema).default([])
});
object({
	places: array(AppPlaceInfoSchema),
	listings: array(AppListingSchema),
	fits: array(AppFitSchema),
	installed: array(InstalledAppSchema),
	jobs: array(AppJobSchema),
	sources: array(AppSourceStatusSchema)
});
var AppInstallSchema = object({
	listing: AppListingIdSchema,
	place: AppPlaceSchema,
	source: AppSourceIdSchema,
	build: AppBuildSchema
});
var AppInstallFileSchema = object({
	place: AppPlaceSchema,
	path: string().min(1).max(1e3).refine((path) => !path.startsWith("/") && !path.split("/").includes(".."), "a path inside the workspace")
});
var AppKeyInputSchema = object({ key: AppKeySchema });
var AppOpenSchema = object({
	key: AppKeySchema,
	where: _enum(["desktop", "screen"]).optional(),
	command: AppCommandSchema.shape.id.optional()
});
var AppOpenedSchema = object({
	opens: AppOpensSchema,
	window: string().optional()
});
var StopForceSchema = boolean().optional();
var AppStopKeySchema = object({
	key: AppKeySchema,
	force: StopForceSchema
});
union([AppStopKeySchema, object({
	window: string().regex(/^0x[0-9a-fA-F]{1,16}$/),
	force: StopForceSchema
})]);
var AppStoppedSchema = object({
	running: boolean(),
	window: string().optional()
});
var AppJobInputSchema = object({
	id: AppJobIdSchema,
	source: AppSourceIdSchema
});
var AppLiftInputSchema = object({
	source: AppSourceIdSchema,
	place: AppPlaceSchema,
	lift: AppLiftSchema
});
var AppLiftedSchema = object({ need: string().optional() });
var AppFixPressSchema = object({
	pick: AgentRunPickSchema,
	sendAt: number().int().positive().optional(),
	sendAtReopen: boolean().optional()
});
var AppFixInputSchema = union([AppFixPressSchema.extend({ job: AppJobInputSchema }), AppFixPressSchema.extend({ key: AppKeySchema })]);
var AppFixStartedSchema = object({ conversation: string().min(1) });
_enum([
	"state",
	"install",
	"installFile",
	"open",
	"stop",
	"remove",
	"cancel",
	"lift",
	"fix"
]);
discriminatedUnion("op", [
	object({
		op: literal("state"),
		places: array(AppPlaceInfoSchema)
	}),
	object({
		op: literal("install"),
		input: AppInstallSchema
	}),
	object({
		op: literal("installFile"),
		input: AppInstallFileSchema
	}),
	object({
		op: literal("open"),
		input: AppOpenSchema
	}),
	object({
		op: literal("stop"),
		input: AppStopKeySchema
	}),
	object({
		op: literal("remove"),
		input: AppKeyInputSchema
	}),
	object({
		op: literal("cancel"),
		input: AppJobInputSchema
	}),
	object({
		op: literal("lift"),
		input: AppLiftInputSchema
	}),
	object({
		op: literal("fix"),
		input: AppFixInputSchema
	})
]);
union([
	object({ state: AppSourceAnswerSchema }),
	object({ job: AppJobSchema }),
	object({ opened: AppOpenedSchema }),
	object({ stopped: AppStoppedSchema }),
	object({ lifted: AppLiftedSchema }),
	object({ fix: AppFixStartedSchema }),
	object({ ok: literal(true) }),
	object({ error: string().min(1).max(500) })
]);
// src/verdict.ts
var windowsOf = (recipe) => recipe.builds.windows ?? {};
var checkOn = (recipe, host) => windowsOf(recipe).checked?.filter((run) => run.host === host).sort((a, b) => b.at.localeCompare(a.at))[0];
var needsGpu = (recipe) => {
	const { runs, needs } = windowsOf(recipe);
	return recipe.kind === "game" || runs === "proton" || needs?.includes("gpu") === true;
};
var hostClassFor = (recipe, host) => {
	if (windowsOf(recipe).runs === "vm") return host.vm?.gpu === true ? "gpu" : "cpu";
	if (host.screen) return "screen";
	return needsGpu(recipe) && host.gpuRun ? "gpu" : "cpu";
};
var localVerdict = (recipe, host) => {
	const at = hostClassFor(recipe, host);
	const { runs, needs, antiCheat, installer } = windowsOf(recipe);
	const blocked = (reason, fix) => ({
		level: "blocked",
		reason,
		host: at,
		...fix === void 0 ? {} : { fix }
	});
	if (antiCheat === "kernel") return blocked("anti-cheat");
	if (runs === "vm") {
		if (host.vm === null || !host.vm.gpu && !host.vm.noGpu) return blocked("needs-kvm", {
			kind: "capability",
			what: "kvm"
		});
	} else if (!host.wine) return blocked("no-wine", { kind: "environment" });
	if (runs !== "vm" && needsGpu(recipe) && !(host.screen && host.screenGpu) && !host.gpuRun) return blocked("needs-gpu", {
		kind: "capability",
		what: "gpu"
	});
	if (needs?.includes("d3d12") === true && !(host.screen && host.screenGpu)) return blocked("d3d12");
	const sizeMB = installer?.sizeMB;
	if (sizeMB !== void 0 && host.freeMB < sizeMB * 3) return blocked("disk");
	const verdict = checkOn(recipe, at)?.verdict ?? "untested";
	if (verdict === "broken") return blocked("broken");
	if (at === "screen" && runs !== "vm" && needsGpu(recipe) && host.idleCard === true) return {
		level: "issues",
		reason: "idle-card",
		host: at
	};
	return {
		level: verdict,
		reason: verdict,
		host: at
	};
};
// src/server/apps-map.ts
var SOURCE = "intentic.windows-apps";
var keyOf = (ref) => {
	switch (ref.kind) {
		case "app": return `${SOURCE}:app:${ref.name}`;
		case "steam": return `${SOURCE}:steam`;
		case "steam-game": return `${SOURCE}:steam:${ref.appId}`;
		case "vm": return `${SOURCE}:vm:${ref.name}`;
	}
};
var PREFIX_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/;
var parseKey = (key) => {
	if (!key.startsWith(`intentic.windows-apps:`)) return;
	const rest = key.slice(22);
	if (rest === "steam") return { kind: "steam" };
	const at = rest.indexOf(":");
	const kind = at === -1 ? rest : rest.slice(0, at);
	const id = at === -1 ? "" : rest.slice(at + 1);
	if (kind === "app" && PREFIX_NAME.test(id)) return {
		kind: "app",
		name: id
	};
	if (kind === "vm" && PREFIX_NAME.test(id)) return {
		kind: "vm",
		name: id
	};
	if (kind === "steam" && /^[1-9]\d{0,9}$/.test(id)) return {
		kind: "steam-game",
		appId: Number(id)
	};
};
var LISTING_ID = /^[a-z0-9][a-z0-9.+-]{0,63}$/;
var lightColor = (hex) => {
	const channel = (at) => {
		const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
		return value <= .03928 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
	};
	return .2126 * channel(1) + .7152 * channel(3) + .0722 * channel(5) > .45;
};
var markOf = (color, slug) => ({
	color,
	...slug === void 0 ? {} : { slug },
	...lightColor(color) ? { dark: true } : {}
});
var recipeMark = ({ mark: { image: _image, ...mark } }) => mark;
var STEAM = "steam";
var isSteamClient = (recipe) => recipe.id === STEAM;
var listingOf = (recipe) => {
	const { id, name, summary, category, publisher, homepage } = recipe;
	const winget = windowsOf(recipe).winget;
	return {
		id,
		name,
		summary,
		category,
		...publisher === void 0 ? {} : { publisher },
		...homepage === void 0 ? {} : { homepage },
		mark: recipeMark(recipe),
		builds: [isSteamClient(recipe) ? "linux" : "windows"],
		packages: winget === void 0 ? {} : { winget }
	};
};
var LAYER_ADDS = "Wine, Proton's launcher and FreeRDP, about 2.5 GB";
var liftOf = (fix) => {
	if (fix === void 0) return;
	return fix.kind === "environment" ? {
		kind: "environment",
		adds: LAYER_ADDS
	} : {
		kind: "capability",
		what: fix.what
	};
};
var howOf = (recipe) => {
	if (isSteamClient(recipe)) return "Linux build, Valve's own; games in Proton";
	switch (windowsOf(recipe).runs) {
		case "wine": return "Windows build, in Wine";
		case "proton": return "Windows build, in Proton";
		case "vm": return "Windows build, in the Windows VM";
		case "steam": return "Windows build, from Steam, in Proton";
		case void 0: return "Windows build";
	}
};
var gigabytes = (mb) => `${Math.max(.1, Math.round(mb / 102.4) / 10)} GB`;
var noteOf = (recipe, local, shared) => {
	switch (local.reason) {
		case "anti-cheat": return "Its kernel-level anti-cheat runs neither in Proton nor in a VM, only on real Windows.";
		case "no-wine": return "This sandbox does not have Wine yet.";
		case "needs-gpu": return `${recipe.kind === "game" ? "Games need" : "It needs"} a GPU, and this sandbox has none.`;
		case "needs-kvm": return "The Windows VM needs KVM, and this sandbox cannot run virtual machines.";
		case "d3d12": return "It needs Direct3D 12, which runs only on your screen with a GPU.";
		case "disk": return `Not enough free space: it needs about ${gigabytes((windowsOf(recipe).installer?.sizeMB ?? 0) * 3)} while it installs.`;
		case "broken": return checkOn(recipe, local.host)?.note ?? "It did not work when it was tried on this kind of sandbox.";
		case "idle-card": return "It would draw on the processor's own graphics, slowly: this computer's graphics card is not lent to this sandbox. Turn on GPU under its Docker capability first.";
		case "issues": return checkOn(recipe, local.host)?.note;
		case "works": return;
		case "untested": {
			if (shared !== void 0 && shared.total > 0) return `Not tried on this kind of sandbox yet. It worked on ${shared.works} of the ${shared.total} sandboxes that shared how it went.`;
			const { protondb } = windowsOf(recipe);
			return protondb === void 0 || protondb.reports === 0 ? void 0 : `Not tried on this kind of sandbox yet. ProtonDB rates it ${protondb.tier} from ${protondb.reports} reports.`;
		}
	}
};
var CLASS_LABEL = {
	cpu: "On the sandbox desktop",
	gpu: "On the desktop with a GPU",
	screen: "On your screen"
};
var factsOf = (recipe) => {
	const { runs, installer, checked = [] } = windowsOf(recipe);
	if (runs === "vm") return [];
	const facts = (needsGpu(recipe) ? ["gpu", "screen"] : ["cpu", "screen"]).map((host) => {
		switch (checkOn(recipe, host)?.verdict) {
			case "works": return {
				label: CLASS_LABEL[host],
				state: "works"
			};
			case "issues": return {
				label: `${CLASS_LABEL[host]}, with issues`,
				state: "works"
			};
			case "broken": return {
				label: CLASS_LABEL[host],
				state: "broken"
			};
			case void 0: return {
				label: CLASS_LABEL[host],
				state: "untested"
			};
		}
	});
	if (runs === "wine" && installer !== void 0) {
		const ranUnattended = checked.some((run) => run.verdict !== "broken");
		facts.push({
			label: "Installs without clicks",
			state: installer.silentArgs === void 0 ? "broken" : ranUnattended ? "works" : "untested"
		});
	}
	return facts;
};
var fitOf = (recipe, local, shared) => {
	const note = noteOf(recipe, local, shared);
	const lift = local.level === "blocked" ? liftOf(local.fix) : void 0;
	const check = checkOn(recipe, local.host);
	const sizeMB = windowsOf(recipe).installer?.sizeMB;
	return {
		listing: recipe.id,
		place: SANDBOX_PLACE,
		source: SOURCE,
		build: isSteamClient(recipe) ? "linux" : "windows",
		how: howOf(recipe),
		verdict: local.level,
		...note === void 0 ? {} : { note: note.slice(0, 200) },
		...lift === void 0 ? {} : { lift },
		facts: factsOf(recipe),
		...sizeMB === void 0 ? {} : { downloadBytes: Math.round(sizeMB * 1024 * 1024) },
		...check === void 0 ? {} : { checked: {
			at: check.at,
			on: check.on
		} },
		shots: [],
		recommended: true
	};
};
var VM_LISTING = "windows-vm";
var VM_NAME = "windows";
var VM_COLOR = "#0078d4";
var vmListing = () => ({
	id: VM_LISTING,
	name: "Windows VM",
	summary: "Windows itself in a virtual machine, Direct3D 11 on the GPU",
	category: "tools",
	homepage: "https://github.com/dockur/windows",
	mark: markOf(VM_COLOR),
	builds: ["windows"],
	packages: {}
});
var VM_BLOCKS = {
	"x86-64": { note: "The Windows VM runs only on an x86-64 computer." },
	kvm: {
		note: "The Windows VM needs KVM, and this sandbox cannot run virtual machines.",
		lift: {
			kind: "capability",
			what: "kvm"
		}
	},
	docker: {
		note: "The Windows VM runs in Docker, which this sandbox is not connected to.",
		lift: {
			kind: "capability",
			what: "docker"
		}
	}
};
var vmFit = (doctor) => {
	const base = {
		listing: VM_LISTING,
		place: SANDBOX_PLACE,
		source: SOURCE,
		build: "windows",
		facts: [],
		shots: [],
		recommended: true
	};
	if (doctor.ready.gpu) return {
		...base,
		how: "A virtual machine, Direct3D 11 on the GPU",
		verdict: "untested"
	};
	if (doctor.ready.noGpu) return {
		...base,
		how: "A virtual machine, 2D only",
		verdict: "untested",
		note: "This sandbox cannot give it Direct3D 11, so it draws in 2D."
	};
	const failing = doctor.checks.find((check) => !check.ok && check.id in VM_BLOCKS);
	const block = failing === void 0 ? void 0 : VM_BLOCKS[failing.id];
	return {
		...base,
		how: "A virtual machine",
		verdict: "blocked",
		note: block?.note ?? "This sandbox cannot run a virtual machine.",
		...block?.lift === void 0 ? {} : { lift: block.lift }
	};
};
var opensOf = (where) => where === "screen" ? "screen" : "browsers";
var problemOf = (last) => {
	if (last === void 0 || last.ok) return;
	if (last.op === "install") return last.exitCode === null ? "Its install was stopped before it finished." : `Its install failed with exit code ${last.exitCode}.`;
	return last.exitCode === null ? void 0 : `It quit with exit code ${last.exitCode} the last time it was opened.`;
};
var fallbackMark = (name) => {
	const palette = [
		"#4A6FA5",
		"#3E7C59",
		"#8A5A44",
		"#6B5B95",
		"#9A6B2F",
		"#2F6E6A",
		"#7A4A6E",
		"#506A32"
	];
	let hash = 0;
	for (const char of name) hash = hash * 31 + char.charCodeAt(0) >>> 0;
	return markOf(palette[hash % palette.length] ?? "#506A32");
};
var installedPrefix = (item, recipe, last, where) => {
	const problem = item.entries.length === 0 && item.running === null ? "Its installer left nothing to open." : problemOf(last);
	return {
		key: keyOf({
			kind: "app",
			name: item.name
		}),
		place: SANDBOX_PLACE,
		source: SOURCE,
		...recipe === void 0 ? {} : { listing: recipe.id },
		build: "windows",
		name: recipe?.name ?? item.entries[0]?.name ?? item.name,
		mark: recipe === void 0 ? fallbackMark(item.name) : recipeMark(recipe),
		running: item.running !== null,
		opens: opensOf(item.running?.where ?? where),
		...item.sizeBytes === void 0 ? {} : { sizeBytes: Math.round(item.sizeBytes) },
		...problem === void 0 ? {} : { problem },
		removable: true
	};
};
var STEAM_COLOR = "#1b2838";
var installedSteam = (recipe, running, last, where) => {
	const problem = running ? void 0 : problemOf(last);
	return {
		key: keyOf({ kind: "steam" }),
		place: SANDBOX_PLACE,
		source: SOURCE,
		...recipe === void 0 ? {} : { listing: recipe.id },
		build: "linux",
		name: "Steam",
		mark: recipe === void 0 ? markOf(STEAM_COLOR, "steam") : recipeMark(recipe),
		running,
		opens: opensOf(where),
		...problem === void 0 ? {} : { problem },
		removable: false
	};
};
var installedSteamGame = (game, recipe, running, last, where) => {
	const problem = running || game.state === "updating" ? void 0 : problemOf(last);
	return {
		key: keyOf({
			kind: "steam-game",
			appId: game.appId
		}),
		place: SANDBOX_PLACE,
		source: SOURCE,
		...recipe === void 0 ? {} : { listing: recipe.id },
		build: "windows",
		name: game.name || recipe?.name || `Steam game ${game.appId}`,
		mark: recipe === void 0 ? markOf(STEAM_COLOR) : recipeMark(recipe),
		running,
		opens: opensOf(where),
		sizeBytes: Math.round(game.sizeBytes),
		...problem === void 0 ? {} : { problem },
		removable: false
	};
};
var installedVm = (vm, where) => {
	if (vm.state !== "running" && vm.state !== "stopped") return;
	return {
		key: keyOf({
			kind: "vm",
			name: vm.name
		}),
		place: SANDBOX_PLACE,
		source: SOURCE,
		listing: VM_LISTING,
		build: "windows",
		name: vm.name === "windows" ? "Windows VM" : `Windows VM ${vm.name}`,
		mark: markOf(VM_COLOR),
		running: vm.state === "running",
		opens: opensOf(where),
		removable: true
	};
};
var jobTarget = (job) => {
	switch (job.kind) {
		case "install": return {
			key: keyOf({
				kind: "app",
				name: job.name
			}),
			listing: job.catalogId
		};
		case "steam": return {
			key: keyOf({ kind: "steam" }),
			listing: STEAM
		};
		case "vm-create": return {
			key: keyOf({
				kind: "vm",
				name: job.name
			}),
			listing: VM_LISTING
		};
	}
};
var phaseOf = (job, name) => {
	switch (job.phase) {
		case "queued": return { phase: "queued" };
		case "download": return { phase: "download" };
		case "verify": return {
			phase: "download",
			detail: "Checking the download"
		};
		case "tricks": return {
			phase: "setup",
			detail: "Preparing Wine for it"
		};
		case "installer": return job.interactive ? {
			phase: "waiting",
			detail: `${name}'s installer is waiting for you`
		} : {
			phase: "install",
			detail: `Running ${name}'s installer`
		};
		case "menu": return {
			phase: "install",
			detail: "Finishing the install"
		};
		case "build": return {
			phase: "setup",
			detail: "Building the virtual machine"
		};
		case "boot": return {
			phase: "install",
			detail: "Windows is installing itself"
		};
		case "done": return { phase: "done" };
		case "failed": return { phase: "failed" };
	}
};
var jobOf = (job, recipe, window) => {
	const target = jobTarget(job);
	const name = recipe?.name ?? (job.kind === "steam" ? "Steam" : job.kind === "vm-create" ? "Windows VM" : job.name);
	const { phase, detail } = phaseOf(job, name);
	const total = job.progress?.total;
	return {
		id: job.id,
		op: "install",
		place: SANDBOX_PLACE,
		source: SOURCE,
		...target.listing === void 0 || !LISTING_ID.test(target.listing) ? {} : { listing: target.listing },
		key: target.key,
		name,
		mark: recipe === void 0 ? markOf(job.color) : recipeMark(recipe),
		phase,
		...phase === "download" && job.progress !== void 0 ? { progress: {
			done: Math.max(0, job.progress.received),
			...total !== void 0 && total > 0 ? { total } : {}
		} } : {},
		...detail === void 0 ? {} : { detail: detail.slice(0, 120) },
		...phase === "waiting" && window !== void 0 ? { window } : {},
		...job.error === void 0 ? {} : { error: job.error.slice(0, 500) },
		fixable: phase === "failed" && job.kind === "install",
		startedAt: job.startedAt,
		updatedAt: job.updatedAt
	};
};
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/schemas/device-apps.js
var DeviceAppManagerSchema = _enum([
	"winget",
	"flatpak",
	"debian",
	"brew"
]);
var DeviceAppIdSchema = string().regex(/^[A-Za-z0-9][A-Za-z0-9._@+-]{0,63}$/);
var DevicePackageIdSchema = string().regex(/^[A-Za-z0-9][A-Za-z0-9._+@/-]{0,199}$/, "letters, digits and . _ + @ / -, starting with a letter or digit");
var DeviceAppPackageSchema = object({
	manager: DeviceAppManagerSchema,
	id: DevicePackageIdSchema
});
var DeviceAppIconSchema = string().regex(/^data:image\/(?:png|svg\+xml);base64,[A-Za-z0-9+/=]+$/);
var DeviceAppSchema = object({
	id: DeviceAppIdSchema,
	name: string().min(1).max(200),
	version: string().max(100).optional(),
	icon: DeviceAppIconSchema.optional(),
	running: boolean(),
	package: DeviceAppPackageSchema.optional(),
	listing: AppListingIdSchema.optional(),
	removable: boolean()
});
var DeviceAppWaitSchema = _enum([
	"elevation",
	"password",
	"installer"
]);
var DeviceAppJobIdSchema = string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/);
var DeviceAppJobSchema = object({
	id: DeviceAppJobIdSchema,
	op: _enum(["install", "remove"]),
	name: string().min(1).max(200),
	listing: AppListingIdSchema.optional(),
	package: DeviceAppPackageSchema.optional(),
	app: DeviceAppIdSchema.optional(),
	phase: AppJobPhaseSchema,
	progress: object({
		done: number().nonnegative(),
		total: number().positive().optional()
	}).optional(),
	detail: string().max(120).optional(),
	waiting: DeviceAppWaitSchema.optional(),
	error: string().max(500).optional(),
	startedAt: string(),
	updatedAt: string()
});
object({
	os: AppOsSchema,
	managers: array(DeviceAppManagerSchema),
	apps: array(DeviceAppSchema),
	jobs: array(DeviceAppJobSchema)
});
DeviceAppJobSchema.extend({ log: array(string()) });
object({
	manager: DeviceAppManagerSchema,
	package: DevicePackageIdSchema,
	name: string().min(1).max(200),
	listing: AppListingIdSchema.optional()
}).strict();
object({ app: DeviceAppIdSchema }).strict();
object({ id: DeviceAppJobIdSchema }).strict();
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/schemas/app-recipe.js
var DebianPackageSchema = string().max(64).regex(/^[a-z0-9][a-z0-9+.-]+$/, "a Debian package name: lowercase letters, digits, \"+\", \"-\" and \".\"");
var AddressSchema = string().regex(/^https:\/\/[^\s'"`$\\]+$/, "an https address with no quotes, spaces, $ or backslash");
var PathSchema = string().regex(/^(?:\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9._+-]+)+$/, "an absolute path of letters, digits and . _ + -, with no ..");
var PICTURE = String.raw`^(?:[a-z0-9][a-z0-9._-]*/)*[a-z0-9][a-z0-9._-]*\.`;
var MarkImageSchema = string().regex(new RegExp(`${PICTURE}(?:png|svg)$`), "a .png or .svg, by its path from the recipe");
var ShotSchema = string().regex(new RegExp(`${PICTURE}(?:png|jpg)$`), "a .png or .jpg, by its path from the recipe");
var RecipeHostSchema = _enum([
	"cpu",
	"gpu",
	"screen"
]);
var RecipeCheckSchema = object({
	at: date(),
	on: string().min(1),
	host: RecipeHostSchema,
	verdict: _enum([
		"works",
		"issues",
		"broken"
	]),
	note: string().max(200).optional(),
	facts: array(AppFactSchema).max(8).optional(),
	shots: array(ShotSchema).max(4).optional()
});
var NeedsSchema = array(_enum([
	"gpu",
	"kvm",
	"d3d12"
])).min(1);
var BuildNoteSchema = string().min(1).max(200);
var VendorPackageSchema = object({
	package: DebianPackageSchema,
	from: discriminatedUnion("kind", [
		object({
			kind: literal("url"),
			url: AddressSchema
		}),
		object({
			kind: literal("github"),
			repository: string().regex(/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/),
			url: AddressSchema
		}),
		object({
			kind: literal("page"),
			page: AddressSchema,
			link: string().regex(/^[^'\s]+$/, "no space or single quote")
		}),
		object({
			kind: literal("apt"),
			key: AddressSchema,
			source: string().regex(/^https:\/\/[A-Za-z0-9._~:/+-]+(?: [A-Za-z0-9._/+-]+)+$/, "the address, the suite and its components"),
			folder: PathSchema.optional()
		})
	]),
	arch: array(_enum(["amd64", "arm64"])).min(1).optional(),
	also: array(DebianPackageSchema).min(1).optional(),
	leaves: array(PathSchema).min(1).optional()
});
var isRegExp = (source) => {
	try {
		return new RegExp(source, "u").unicode;
	} catch {
		return false;
	}
};
var RecipeDataSchema = object({
	folders: array(string().regex(/^[a-z0-9-]+(?:\/(?!\.{1,2}$)[^/]+)?$/, "a home folder, or \"config/<name>\"")).min(1),
	signIn: union([_enum(["none", "again"]), object({ onePlace: string().min(1) })]).optional(),
	fetched: string().refine(isRegExp, "not a regular expression").optional()
});
var RecipeCommandSchema = AppCommandSchema.extend({ args: array(string().min(1)).min(1) });
var LinuxBuildSchema = object({
	debian: DebianPackageSchema.optional(),
	vendor: VendorPackageSchema.optional(),
	flatpak: DevicePackageIdSchema.optional(),
	desktop: array(string().regex(/^[A-Za-z0-9][A-Za-z0-9._+-]*$/)).min(1).optional(),
	args: array(string().min(1)).min(1).optional(),
	asUser: literal(true).optional(),
	needs: NeedsSchema.optional(),
	commands: array(RecipeCommandSchema).min(1).max(12).optional(),
	data: RecipeDataSchema.optional(),
	note: BuildNoteSchema.optional(),
	checked: array(RecipeCheckSchema).min(1).optional()
}).refine(({ debian, vendor }) => debian === void 0 || vendor === void 0, "Debian's package and its maker's own: keep one");
var WindowsInstallerSchema = object({
	url: AddressSchema,
	sha256: string().regex(/^[0-9a-f]{64}$/),
	version: string().min(1),
	type: _enum([
		"exe",
		"msi",
		"zip",
		"portable-exe"
	]),
	silentArgs: array(string()).optional(),
	exe: string().min(1).optional(),
	tricks: array(string().regex(/^[\w.=-]+$/)).min(1).optional(),
	sizeMB: number().positive().optional()
});
var ProtonDbSchema = object({
	tier: _enum([
		"platinum",
		"gold",
		"silver",
		"bronze",
		"borked",
		"native",
		"pending"
	]),
	reports: number().int().nonnegative()
});
var WindowsBuildSchema = object({
	winget: DevicePackageIdSchema.optional(),
	runs: _enum([
		"wine",
		"proton",
		"steam",
		"vm"
	]).optional(),
	installer: WindowsInstallerSchema.optional(),
	steamApp: number().int().positive().optional(),
	umu: string().min(1).optional(),
	needs: NeedsSchema.optional(),
	antiCheat: literal("kernel").optional(),
	protondb: ProtonDbSchema.optional(),
	note: BuildNoteSchema.optional(),
	checked: array(RecipeCheckSchema).min(1).optional()
}).refine(({ protondb, steamApp }) => protondb === void 0 || steamApp !== void 0, "ProtonDB knows a game by its Steam number: steamApp");
var MacosBuildSchema = object({ brew: DevicePackageIdSchema.optional() });
var RecipeKindSchema = _enum([
	"app",
	"game",
	"store"
]);
var AppRecipeSchema = AppListingSchema.pick({
	id: true,
	name: true,
	summary: true,
	category: true,
	publisher: true,
	homepage: true
}).extend({
	kind: RecipeKindSchema.optional(),
	mark: AppMarkSchema.omit({ image: true }).extend({ image: MarkImageSchema.optional() }),
	builds: object({
		linux: LinuxBuildSchema.optional(),
		windows: WindowsBuildSchema.optional(),
		macos: MacosBuildSchema.optional()
	}).refine((builds) => Object.values(builds).some((build) => build !== void 0), "an app has a build for some system")
});
// src/server/catalog.ts
var recipesFolder = (extensionDir) => join(extensionDir, "app-recipes");
var loadRecipes = (api) => {
	const folder = recipesFolder(api.extensionDir);
	const attempt = (what, read) => {
		try {
			return read();
		} catch (error) {
			api.log(`${what}: ${error instanceof Error ? error.message : String(error)}`);
			return;
		}
	};
	return (attempt("app-recipes", () => readdirSync(folder)) ?? []).filter((name) => name.endsWith(".json")).sort().flatMap((name) => attempt(`app-recipes/${name}`, () => AppRecipeSchema.parse(JSON.parse(readFileSync(join(folder, name), "utf8")))) ?? []);
};
var compatBase = () => (process.env["WINDOWS_APPS_COMPAT_URL"] ?? "https://api.intentic.dev").replace(/\/+$/, "");
var SummarySchema = object({
	generatedAt: string(),
	entries: record(string(), object({
		works: number().int().nonnegative(),
		total: number().int().nonnegative()
	}))
});
var SUMMARY_TTL_MS = 216e5;
var summaryCachePath = (cacheDir) => join(cacheDir, "compat-summary.json");
var readSummaryCache = (path, ttl = SUMMARY_TTL_MS) => {
	try {
		const raw = JSON.parse(readFileSync(path, "utf8"));
		if (typeof raw.fetchedAt !== "number" || Date.now() - raw.fetchedAt > ttl) return;
		const parsed = SummarySchema.safeParse(raw.summary);
		return parsed.success ? parsed.data : void 0;
	} catch {
		return;
	}
};
var compatSummary = async (api, io, force = false) => {
	const path = summaryCachePath(api.cacheDir);
	if (!force) {
		const cached = readSummaryCache(path);
		if (cached !== void 0) return cached;
	}
	try {
		const response = await io.fetch(`${compatBase()}/compat/summary`, {
			headers: { accept: "application/json" },
			signal: AbortSignal.timeout(1e4)
		});
		if (!response.ok) return readSummaryCache(path);
		const parsed = SummarySchema.safeParse(await response.json());
		if (!parsed.success) {
			api.log(`compat/summary: unexpected answer`);
			return readSummaryCache(path);
		}
		try {
			mkdirSync(dirname(path), { recursive: true });
			writeFileSync(path, JSON.stringify({
				fetchedAt: Date.now(),
				summary: parsed.data
			}));
		} catch {}
		return parsed.data;
	} catch (error) {
		api.log(`compat/summary: ${error instanceof Error ? error.message : String(error)}`);
		return readSummaryCache(path);
	}
};
var sharedResultsNow = (api, io) => {
	const path = summaryCachePath(api.cacheDir);
	const fresh = readSummaryCache(path);
	if (fresh !== void 0) return fresh.entries;
	if (refetching === void 0) refetching = compatSummary(api, io, true).finally(() => {
		refetching = void 0;
	});
	return readSummaryCache(path, Number.POSITIVE_INFINITY)?.entries ?? {};
};
var refetching;
// src/server/playing.ts
/** The game this command line is, if any: Steam's reaper in front of each of its games (`reaper SteamLaunch AppId=570 -- …`),
*  or `games run <program>`. Pure. */
var gameOf = (argv) => {
	if (argv.includes("SteamLaunch")) {
		const appId = Number(argv.find((word) => /^AppId=\d+$/.test(word))?.slice(6));
		return appId > 0 ? { appId } : void 0;
	}
	const at = argv.findIndex((word) => basename(word) === "games");
	const program = argv[at + 2];
	return (at === 0 || at === 1) && argv[at + 1] === "run" && program !== void 0 ? { program: basename(program.replaceAll("\\", "/")) } : void 0;
};
var gamesIn = async (procRoot = "/proc") => {
	const pids = (await readdir(procRoot).catch(() => [])).filter((name) => /^\d+$/.test(name));
	const games = (await Promise.all(pids.map((pid) => readFile(join(procRoot, pid, "cmdline"), "utf8").catch(() => "")))).flatMap((line) => gameOf(line.split("\0").filter((word) => word !== "")) ?? []);
	return [...new Map(games.map((game) => [game.appId ?? game.program, game])).values()];
};
var WATCH_MS = 2e4;
/** Holds the sandbox for as long as a game runs, by the game's name. Answers the end of the watch. */
var holdWhilePlaying = (api, io, reader, everyMs = WATCH_MS) => {
	let hold;
	let playing = "";
	let over = false;
	const look = async () => {
		const games = await io.runningGames();
		const now = games.map((game) => game.appId ?? game.program).join(" ");
		if (now === playing || over) return;
		playing = now;
		const names = games.length === 0 ? [] : (await reader.steam()).games;
		const label = games.map((game) => names.find((one) => one.appId === game.appId)?.name ?? game.program ?? "A game").join(", ");
		const before = hold;
		hold = games.length === 0 || over ? void 0 : api.work.hold(label);
		before?.dispose();
	};
	const tick = () => void look().catch((error) => api.log(`games running: ${errorMessage(error)}`));
	const timer = setInterval(tick, everyMs);
	timer.unref?.();
	tick();
	return { dispose: () => {
		over = true;
		clearInterval(timer);
		hold?.dispose();
		hold = void 0;
	} };
};
// src/server/cli.ts
var cliPath = (extensionDir, tool) => join(extensionDir, "bin", tool);
var nodeExecFile = (file, args, options) => new Promise((resolve) => {
	execFile(file, [...args], {
		cwd: options.cwd,
		timeout: options.timeout,
		maxBuffer: options.maxBuffer,
		killSignal: "SIGKILL"
	}, (error, stdout, stderr) => {
		const code = error === null ? 0 : typeof error.code === "number" ? error.code : 1;
		resolve({
			stdout: String(stdout),
			stderr: String(stderr),
			code,
			error: error === null ? void 0 : errorMessage(error)
		});
	});
});
var nodeSpawn = (file, args, options) => spawn(file, [...args], options);
var defaultIO = () => ({
	execFile: nodeExecFile,
	spawn: nodeSpawn,
	fetch,
	runningGames: () => gamesIn()
});
var cliJson = async (io, api, tool, args, schema, timeoutMs = 2e4) => {
	const result = await io.execFile(process.execPath, [cliPath(api.extensionDir, tool), ...args], {
		cwd: api.workspaceRoot,
		timeout: timeoutMs,
		maxBuffer: 16777216
	});
	const text = result.stdout.trim();
	if (text === "") {
		api.log(`${tool} ${args.join(" ")}: no output${result.error === void 0 ? "" : ` (${result.error})`}`);
		return;
	}
	const start = text.search(/[[{]/);
	try {
		const parsed = schema.safeParse(JSON.parse(start === -1 ? text : text.slice(start)));
		if (!parsed.success) {
			api.log(`${tool} ${args.join(" ")}: unexpected output: ${parsed.error.issues[0]?.message ?? "invalid"}`);
			return;
		}
		return parsed.data;
	} catch {
		api.log(`${tool} ${args.join(" ")}: output was not JSON`);
		return;
	}
};
var cliRun = async (io, api, tool, args, timeoutMs = 6e4) => {
	const result = await io.execFile(process.execPath, [cliPath(api.extensionDir, tool), ...args], {
		cwd: api.workspaceRoot,
		timeout: timeoutMs,
		maxBuffer: 4194304
	});
	if (result.code !== 0) api.log(`${tool} ${args.join(" ")}: exit ${result.code}${result.error === void 0 ? "" : ` (${result.error})`}`);
	return result.code;
};
var spawnDetached = (io, api, spec) => {
	let fd;
	try {
		fd = openSync(spec.logPath, "a");
	} catch (error) {
		api.log(`could not open ${spec.logPath}: ${errorMessage(error)}`);
		return;
	}
	try {
		const child = io.spawn(spec.file, spec.args, {
			cwd: api.workspaceRoot,
			detached: true,
			stdio: [
				"ignore",
				fd,
				fd
			],
			env: {
				...process.env,
				...spec.env
			}
		});
		child.unref();
		child.on("error", (error) => api.log(`spawn ${spec.file} failed: ${errorMessage(error)}`));
		if (spec.onExit !== void 0) child.on("exit", (code) => spec.onExit?.(typeof code === "number" ? code : null));
		return child.pid;
	} catch (error) {
		api.log(`spawn ${spec.file} failed: ${errorMessage(error)}`);
		return;
	} finally {
		closeSync(fd);
	}
};
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/ids/conversation-words.js
var CONVERSATION_WORDS = `
acorn alley almond alpaca amber anchor ant apple apron arena arrow aspen atlas atom attic aurora autumn avenue
badge badger bag bagel bakery ball bamboo banana banjo banner barn barrel basil basket bay beach bean bear
beaver bed bee beet beetle bell belt bench berry bike birch bird bison boat book boot bottle bowl box bread
breeze brick bridge brook broom brush bucket bud bun bunny burger bus bush butter button cabin cactus cafe cake
calf camel camera canal canary candle candy canoe canvas canyon car card carpet carrot cart cashew castle cat
cave cedar celery cellar cello cereal chair chalk cheese cherry chess chick chili cider city clam cliff clock
cloud clover coast coat cobra cocoa cod coffee coin comb comet comic cookie copper coral cork corn cosmos cougar
coyote crab crane crater crayon cream creek crepe crown cub cup curry daisy dawn deer delta desert desk dew
diary dice dish dog doll domino donkey donut door dove dream dress drum duck dune dusk eagle earth echo egg elk
ember emu eraser falcon fan farm fawn fence fern ferret field fig fish flag flame floor flour flower flute foal
fog forest fox frame frog frost fudge galaxy garage garden garlic gate gecko gem ginger glass globe glove glue
goat gold gong goose grape grass grove guava guitar gulf gull hail hammer harbor hare harp hat hawk hazel helmet
hen herb heron hill hippo honey hoodie hook horn horse hotel hut ice igloo iguana inn iris iron island ivy
jacket jade jaguar jam jar jelly jet jewel juice jungle kale kayak kettle kiosk kite kitten kiwi knot koala
ladder lagoon lake lamb lamp laser latte lava leaf lemon lens lilac lily lime lion lizard llama lobby lodge loft
lotus lynx magnet mango map maple marble market marsh mask meadow medal melody melon meteor milk mill mint
mirror mist mitten mocha monkey moon moose moss moth mouse movie muffin mug mule museum nail napkin nebula
nectar needle noodle noon novel oak oar oasis oat ocean olive onion opal orange orbit orca orchid otter oven owl
oyster paddle paint palace palm pan panda papaya paper parcel park parrot pasta pea peach peak peanut pear pearl
pebble pen pencil pepper petal phone photo piano pickle pie pier pigeon pillow pine pixel pizza plane planet
plate plaza plum pocket poem pollen pond pony pool poppy porch poster pot potato puddle puffin puma puppy purse
puzzle quartz quilt rabbit radio radish raft rain rake ramen ranch raven reed reef rhino ribbon rice ridge ring
river robin robot rock rocket roof rope rose ruby rug ruler saddle sage sail salad salmon salt sand sauce scarf
scone sea seal seed sesame shark sheep shelf shield ship shirt shoe shop shore shovel shrimp silver skate ski
sky sled sloth smile snail snake snow soap sock soda sofa soil song soup spark spider sponge spoon sprout squash
squid stamp star statue stone stool stork storm stream street studio sugar summer summit sun sunset sushi swan
syrup taco tape taxi tea teapot teddy temple tent ticket tide tiger toad toast toffee tofu tomato torch toucan
towel tower town toy train tram tray tree trophy trout truck tub tuba tulip tuna tundra tunnel turnip turtle
twig valley van vase vine violet violin wafer waffle wagon wallet walnut walrus wave whale wheel willow
wind winter wolf wood yak yard yogurt zebra zipper
`.trim().split(/\s+/);
// node_modules/.pnpm/@intentic+sandbox-contract@1.486.0/node_modules/@intentic/sandbox-contract/dist/ids/conversation-ids.js
var TAIL_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
var TAIL_LENGTH = 4;
[...TAIL_ALPHABET];
new Set(CONVERSATION_WORDS);
new RegExp(`^([a-z]+)-[${TAIL_ALPHABET}]{${TAIL_LENGTH}}$`);
var FNV_OFFSET = 0x811c9dc5;
var FNV_PRIME = 16777619;
var fnvDigest = (text) => {
	let hash = FNV_OFFSET;
	for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
	return (hash >>> 0).toString(36).padStart(7, "0");
};
// src/contract.ts
var HostClassSchema = RecipeHostSchema;
var TierSchema = _enum([
	"wine",
	"proton",
	"steam",
	"vm"
]);
var WinappDoctorSchema = object({
	wine: string().nullable(),
	winetricks: string().nullable(),
	layer: boolean(),
	screen: object({
		available: boolean(),
		gpu: boolean()
	}),
	desktop: object({
		running: boolean(),
		display: string().optional()
	}),
	ntsync: boolean(),
	stateDir: string(),
	freeMB: number().nonnegative()
});
var GamesDoctorSchema = object({
	umu: string().nullable(),
	screen: object({
		available: boolean(),
		gpu: boolean(),
		idleCard: boolean().optional()
	}),
	gpuRun: object({
		available: boolean(),
		detail: string()
	}),
	steam: object({
		installed: boolean(),
		running: boolean(),
		dir: string()
	}),
	ntsync: boolean()
});
var WinvmDoctorSchema = object({
	checks: array(object({
		id: string(),
		label: string(),
		ok: boolean(),
		detail: string(),
		fix: string().optional()
	})),
	ready: object({
		gpu: boolean(),
		noGpu: boolean()
	}),
	vms: array(object({
		name: string(),
		state: _enum([
			"running",
			"stopped",
			"creating",
			"missing"
		]),
		gpu: boolean()
	}))
});
var AppEntrySchema = object({
	id: string(),
	name: string(),
	kind: _enum([
		"start",
		"exe",
		"windows"
	]),
	path: string(),
	icon: string().optional(),
	wmClass: string().optional()
});
var WinappListSchema = array(object({
	name: string(),
	prefix: string(),
	created: string().optional(),
	source: string().optional(),
	exe: string().optional(),
	catalogId: string().optional(),
	gpu: object({ dxvk: boolean() }).optional(),
	entries: array(AppEntrySchema).default([]),
	running: object({
		pid: number().int(),
		since: string(),
		where: _enum(["screen", "desktop"]),
		runId: string()
	}).nullable().default(null),
	sizeBytes: number().nonnegative().optional()
}));
var SteamGameSchema = object({
	appId: number().int().positive(),
	name: string(),
	installDir: string(),
	sizeBytes: number().nonnegative(),
	state: _enum(["installed", "updating"]),
	lastPlayed: string().optional()
});
var GamesLibrarySchema = object({
	steamDir: string(),
	installed: boolean(),
	games: array(SteamGameSchema)
});
var JobPhaseSchema = _enum([
	"queued",
	"download",
	"verify",
	"tricks",
	"installer",
	"menu",
	"build",
	"boot",
	"done",
	"failed"
]);
var JobStatusFileSchema = object({
	pid: number().int(),
	name: string(),
	phase: JobPhaseSchema,
	progress: object({
		received: number().nonnegative(),
		total: number().nonnegative().optional()
	}).optional(),
	interactive: boolean().default(false),
	windowClass: string().optional(),
	startedAt: string(),
	updatedAt: string(),
	exitCode: number().int().optional(),
	error: string().optional()
});
var ResultLineSchema = discriminatedUnion("op", [
	object({
		op: _enum(["install", "run"]),
		at: string(),
		runId: string(),
		app: string(),
		catalogId: string().optional(),
		tier: TierSchema,
		host: HostClassSchema,
		wine: string().optional(),
		exitCode: number().int().nullable(),
		durationMs: number().nonnegative()
	}),
	object({
		op: literal("window"),
		at: string(),
		runId: string(),
		app: string()
	}),
	object({
		op: literal("rating"),
		at: string(),
		app: string(),
		catalogId: string().optional(),
		value: _enum(["up", "down"])
	}),
	object({
		op: literal("unrate"),
		at: string(),
		app: string(),
		catalogId: string().optional()
	})
]);
object({
	wine: boolean(),
	screen: boolean(),
	screenGpu: boolean(),
	idleCard: boolean().optional(),
	gpuRun: boolean(),
	desktopRunning: boolean(),
	vm: object({
		gpu: boolean(),
		noGpu: boolean()
	}).nullable(),
	freeMB: number().nonnegative()
});
var VerdictReasonSchema = _enum([
	"anti-cheat",
	"no-wine",
	"needs-gpu",
	"needs-kvm",
	"d3d12",
	"disk",
	"broken",
	"idle-card",
	"issues",
	"works",
	"untested"
]);
var VerdictFixSchema = discriminatedUnion("kind", [object({ kind: literal("environment") }), object({
	kind: literal("capability"),
	what: _enum([
		"gpu",
		"kvm",
		"docker"
	])
})]);
object({
	level: _enum([
		"works",
		"issues",
		"blocked",
		"untested"
	]),
	reason: VerdictReasonSchema,
	host: HostClassSchema,
	fix: VerdictFixSchema.optional()
});
_enum(["screen", "desktop"]);
object({
	op: _enum(["install", "run"]),
	ok: boolean(),
	at: string(),
	exitCode: number().int().nullable()
});
var JobKindSchema = _enum([
	"install",
	"steam",
	"vm-create"
]);
var JobSchema = object({
	id: string(),
	kind: JobKindSchema,
	name: string(),
	title: string(),
	color: string(),
	catalogId: string().optional(),
	phase: JobPhaseSchema,
	progress: object({
		received: number(),
		total: number().optional()
	}).optional(),
	interactive: boolean(),
	windowClass: string().optional(),
	startedAt: string(),
	updatedAt: string(),
	state: _enum([
		"running",
		"done",
		"failed"
	]),
	error: string().optional()
});
// src/server/fix.ts
var FIX_ROLE = "windows-apps-fix";
var askedOf = ({ pick, sendAt, sendAtReopen }) => ({
	pick,
	sendAt,
	sendAtReopen
});
var PREFIX_HOW = "Use the windows-apps CLIs in this workspace (winapp, games, winvm under the extension's bin/): diagnose with their doctors, fix the prefix with winapp tricks / winetricks verbs and any override the prefix's winapp.json takes, then verify with winapp run. Record the winetricks/override recipe that worked so it survives (the prefix's own files), and say plainly in your reply what the recipe was.";
var standing = (subject, doctors) => [
	...subject.recipe === void 0 ? [] : [`Its app recipe:\n${JSON.stringify(subject.recipe)}`],
	...subject.job === void 0 ? [] : [`Job ${subject.job.id}: phase ${subject.job.phase}${subject.job.error === void 0 ? "" : `, error: ${subject.job.error}`}${subject.job.interactive ? " (the installer needed clicks)" : ""}.`],
	...subject.last === void 0 ? [] : [`Last recorded result: ${JSON.stringify(subject.last)}`],
	`winapp doctor: ${JSON.stringify(doctors.winapp ?? "unavailable")}`,
	`games doctor: ${JSON.stringify(doctors.games ?? "unavailable")}`,
	`winvm doctor: ${JSON.stringify(doctors.winvm ?? "unavailable")}`,
	...subject.logTail === void 0 || subject.logTail === "" ? [] : [`--- job log tail ---\n${subject.logTail}`]
];
var problemId = (name) => `${FIX_ROLE}-${name.replaceAll(/[^a-zA-Z0-9-]/gu, "-").slice(0, 32)}-${fnvDigest(name)}`;
var startFix = async ({ api, io, desk }, subject, press) => {
	const [winapp, games, winvm] = await Promise.all([
		cliJson(io, api, "winapp", ["doctor", "--json"], WinappDoctorSchema, 3e4),
		cliJson(io, api, "games", ["doctor", "--json"], GamesDoctorSchema, 3e4),
		cliJson(io, api, "winvm", ["doctor", "--json"], WinvmDoctorSchema, 3e4)
	]);
	const now = standing(subject, {
		winapp,
		games,
		winvm
	});
	const attempt = await desk.start({
		id: problemId(subject.name),
		title: subject.title.slice(0, 80),
		brief: [
			`${subject.what} is not working in this sandbox. Make it work.`,
			subject.how,
			...now
		].join("\n\n"),
		nudge: [`${subject.what} is still not working, and Fix was pressed again. This is how it stands now:`, ...now].join("\n\n")
	}, press);
	if (attempt.kind === "refused") throw new Error(attempt.reason);
	return { conversation: attempt.conversationId };
};
// src/server/launch.ts
var resultsPath = (dir) => join(dir, "results.jsonl");
var appendResult = (dir, line) => {
	try {
		appendFileSync(resultsPath(dir), `${JSON.stringify(line)}\n`);
	} catch (error) {}
};
var WAIT_SCRIPT = `// windows-apps desktop wait: poll winapp doctor until the sandbox desktop is up, then run the command.
import { execFile, spawn } from "node:child_process";
const cfg = JSON.parse(process.env.WA_LAUNCH ?? "{}");
const deadline = Date.now() + (cfg.waitMs ?? 120000);
const up = () =>
    new Promise((resolve) => {
        execFile(process.execPath, [cfg.doctor, "doctor", "--json"], { cwd: cfg.cwd, timeout: 15000 }, (error, stdout) => {
            if (error) { resolve(false); return; }
            try { resolve(JSON.parse(stdout).desktop?.running === true); } catch { resolve(false); }
        });
    });
const wait = async () => {
    while (Date.now() < deadline) {
        if (await up()) return true;
        await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return false;
};
wait().then((ready) => {
    if (!ready) {
        console.error("windows-apps: the sandbox desktop did not come up within two minutes");
        process.exit(1);
    }
    const child = spawn(process.execPath, [cfg.script, ...cfg.args], { cwd: cfg.cwd, stdio: "inherit", env: process.env });
    child.on("error", (error) => { console.error(String(error)); process.exit(1); });
    child.on("exit", (code, signal) => process.exit(code ?? (signal === null ? 0 : 1)));
});
`;
var waitScriptPath = (stateDir) => join(stateDir, "jobs", "desktop-wait.mjs");
var ensureWaitScript = (api) => {
	const path = waitScriptPath(api.stateDir);
	if (!existsSync(path)) {
		mkdirSync(join(api.stateDir, "jobs"), { recursive: true });
		writeFileSync(path, WAIT_SCRIPT);
	}
	return path;
};
var lastWords = (logPath, tool) => {
	try {
		const line = readFileSync(logPath, "utf8").trimEnd().split("\n").at(-1)?.trim() ?? "";
		return (line.startsWith(`${tool}: `) ? line.slice(tool.length + 2) : line).slice(0, 300);
	} catch {
		return "";
	}
};
var spawnLaunch = (io, api, spec) => {
	const logPath = join(api.stateDir, "jobs", `${spec.logName}.log`);
	let onExit = () => {};
	const exited = new Promise((resolve) => {
		onExit = resolve;
	});
	const launched = { failedWithin: async (ms) => {
		let timer;
		const code = await Promise.race([exited, new Promise((resolve) => {
			timer = setTimeout(() => resolve(void 0), ms);
		})]);
		clearTimeout(timer);
		return code === void 0 || code === null || code === 0 ? void 0 : lastWords(logPath, spec.tool);
	} };
	if (spec.where === "desktop" && !spec.desktopRunning) {
		spawnDetached(io, api, {
			file: process.execPath,
			args: [ensureWaitScript(api)],
			logPath,
			onExit,
			env: { WA_LAUNCH: JSON.stringify({
				doctor: cliPath(api.extensionDir, "winapp"),
				script: cliPath(api.extensionDir, spec.tool),
				args: spec.args,
				cwd: api.workspaceRoot,
				waitMs: spec.waitMs ?? 12e4
			}) }
		});
		return launched;
	}
	spawnDetached(io, api, {
		file: process.execPath,
		args: [cliPath(api.extensionDir, spec.tool), ...spec.args],
		logPath,
		onExit
	});
	return launched;
};
var watchForWindow = (api, spec) => {
	const classes = new Set(spec.windowClasses.map((c) => c.toLowerCase()));
	if (classes.size === 0) return;
	const deadline = Date.now() + (spec.ms ?? 6e4);
	const timer = setInterval(() => {
		(async () => {
			try {
				if (((await api.daemon.rpc.system.desktop()).list ?? []).some((window) => classes.has(window.app.toLowerCase()))) {
					clearInterval(timer);
					appendResult(spec.resultsDir, {
						op: "window",
						at: (/* @__PURE__ */ new Date()).toISOString(),
						runId: spec.runId,
						app: spec.app
					});
					return;
				}
			} catch (error) {
				api.log(`window watch for ${spec.app}: ${errorMessage(error)}`);
			}
			if (Date.now() >= deadline) clearInterval(timer);
		})();
	}, 2e3);
	timer.unref?.();
};
// src/server/local.ts
var localAppsDir = (api, doctor) => doctor?.stateDir ?? join(api.workspaceRoot, ".intentic", "local", "windows-apps");
var readResultLines = (dir) => {
	let text;
	try {
		text = readFileSync(resultsPath(dir), "utf8");
	} catch {
		return [];
	}
	const lines = [];
	for (const raw of text.split("\n")) {
		const trimmed = raw.trim();
		if (trimmed === "") continue;
		try {
			const parsed = ResultLineSchema.safeParse(JSON.parse(trimmed));
			if (parsed.success) lines.push(parsed.data);
		} catch {}
	}
	return lines;
};
var readResultLinesSince = (dir, offset) => {
	let text;
	try {
		text = readFileSync(resultsPath(dir), "utf8");
	} catch {
		return {
			lines: [],
			ends: [],
			offset
		};
	}
	const from = offset > text.length ? 0 : offset;
	const lines = [];
	const ends = [];
	let start = from;
	for (let newline = text.indexOf("\n", start); newline !== -1; newline = text.indexOf("\n", start)) {
		const trimmed = text.slice(start, newline).trim();
		start = newline + 1;
		if (trimmed === "") continue;
		try {
			const parsed = ResultLineSchema.safeParse(JSON.parse(trimmed));
			if (parsed.success) {
				lines.push(parsed.data);
				ends.push(start);
			}
		} catch {}
	}
	return {
		lines,
		ends,
		offset: start
	};
};
// src/server/state.ts
var DOCTOR_TTL_MS = 3e4;
var VM_TTL_MS = 6e4;
var baseName = (path) => {
	const cleaned = path.replaceAll("\\", "/");
	const at = cleaned.lastIndexOf("/");
	return (at === -1 ? cleaned : cleaned.slice(at + 1)).toLowerCase();
};
var windowClassesOf = (entries) => {
	const classes = /* @__PURE__ */ new Set();
	for (const entry of entries) {
		if (entry.wmClass !== void 0 && entry.wmClass !== "") classes.add(entry.wmClass.toLowerCase());
		const base = baseName(entry.path).replace(/\.lnk$/, ".exe");
		if (base !== "") classes.add(base);
	}
	return [...classes];
};
var lastResults = (lines) => {
	const last = /* @__PURE__ */ new Map();
	for (const line of lines) {
		if (line.op !== "install" && line.op !== "run") continue;
		const previous = last.get(line.app);
		if (previous === void 0 || line.at > previous.at) last.set(line.app, {
			op: line.op,
			ok: line.exitCode === 0,
			at: line.at,
			exitCode: line.exitCode
		});
	}
	return last;
};
var LIST_TTL_MS = 2e3;
var StateReader = class {
	api;
	io;
	jobStore;
	cache = /* @__PURE__ */ new Map();
	constructor(api, io, jobStore) {
		this.api = api;
		this.io = io;
		this.jobStore = jobStore;
	}
	cached(key, ttl, read) {
		const hit = this.cache.get(key);
		if (hit !== void 0 && Date.now() - hit.at < ttl) return hit.value;
		const value = read();
		this.cache.set(key, {
			at: Date.now(),
			value
		});
		value.then(() => {
			if (this.cache.get(key)?.value === value) this.cache.set(key, {
				at: Date.now(),
				value
			});
		});
		return value;
	}
	forget(...keys) {
		for (const key of keys) this.cache.delete(key);
	}
	winapp() {
		return this.cached("winapp", DOCTOR_TTL_MS, () => cliJson(this.io, this.api, "winapp", ["doctor", "--json"], WinappDoctorSchema));
	}
	games() {
		return this.cached("games", DOCTOR_TTL_MS, () => cliJson(this.io, this.api, "games", ["doctor", "--json"], GamesDoctorSchema));
	}
	vmDoctor() {
		return this.cached("vm", VM_TTL_MS, () => cliJson(this.io, this.api, "winvm", ["doctor", "--json"], WinvmDoctorSchema));
	}
	async localDir() {
		return localAppsDir(this.api, await this.winapp());
	}
	async desktopRunning() {
		try {
			return (await this.api.daemon.rpc.system.desktop()).running;
		} catch (error) {
			this.api.log(`system.desktop: ${error instanceof Error ? error.message : String(error)}`);
			return false;
		}
	}
	async hostFacts() {
		const [winapp, games, vm, desktopRunning] = await Promise.all([
			this.winapp(),
			this.games(),
			this.vmDoctor(),
			this.desktopRunning()
		]);
		return {
			wine: winapp?.wine != null && winapp.layer,
			screen: (winapp?.screen.available ?? false) || (games?.screen.available ?? false),
			screenGpu: winapp?.screen.gpu ?? games?.screen.gpu ?? false,
			...games?.screen.idleCard === true ? { idleCard: true } : {},
			gpuRun: games?.gpuRun.available ?? false,
			desktopRunning,
			vm: vm === void 0 ? null : {
				gpu: vm.ready.gpu,
				noGpu: vm.ready.noGpu
			},
			freeMB: winapp?.freeMB ?? 0
		};
	}
	async listItems() {
		return await this.cached("list", LIST_TTL_MS, () => cliJson(this.io, this.api, "winapp", ["list", "--json"], WinappListSchema, 3e4)) ?? [];
	}
	async lastResults() {
		return lastResults(readResultLines(await this.localDir()));
	}
	jobList() {
		return this.jobStore.refresh();
	}
	async steam() {
		const [library, doctor] = await Promise.all([this.cached("library", LIST_TTL_MS, () => cliJson(this.io, this.api, "games", ["library", "--json"], GamesLibrarySchema, 3e4)), this.games()]);
		return {
			installed: library?.installed ?? doctor?.steam.installed ?? false,
			running: doctor?.steam.running ?? false,
			games: library?.games ?? []
		};
	}
};
// src/server/windows.ts
var windowMatches = (windowApp, classes) => {
	const app = windowApp.toLowerCase();
	const bare = (name) => name.toLowerCase().replace(/\.exe$/, "");
	return classes.some((cls) => {
		const candidate = cls.toLowerCase();
		return app === candidate || bare(app) === bare(candidate);
	});
};
var findAppWindow = (windows, classes, hints = {}) => {
	const byClass = windows.find((window) => windowMatches(window.app, classes));
	if (byClass !== void 0) return byClass;
	const title = hints.title?.trim().toLowerCase();
	const byTitle = title === void 0 || title === "" ? void 0 : windows.find((window) => window.title?.toLowerCase().includes(title) === true);
	if (byTitle !== void 0) return byTitle;
	const fresh = hints.before === void 0 ? [] : windows.filter((window) => !hints.before?.has(window.id) && window.app.toLowerCase() === "exe");
	return fresh.length === 1 ? fresh[0] : void 0;
};
var desktopWindows = async (api) => {
	try {
		return (await api.daemon.rpc.system.desktop()).list ?? [];
	} catch (error) {
		api.log(`system.desktop: ${errorMessage(error)}`);
		return [];
	}
};
var waitForWindow = async (api, match, options) => {
	if (match.classes.length === 0 && match.title === void 0) return;
	const deadline = Date.now() + options.ms;
	while (options.signal?.aborted !== true) {
		const found = findAppWindow(await desktopWindows(api), match.classes, {
			title: match.title,
			before: match.before
		});
		if (found !== void 0) return found.id;
		if (Date.now() >= deadline) return;
		await new Promise((resolve) => setTimeout(resolve, options.everyMs ?? 1e3));
	}
};
// src/server/apps-source.ts
var FILE_TYPES = [
	".exe",
	".msi",
	".zip"
];
var WINDOW_WAIT_MS = 15e3;
var SCREEN_WAIT_MS = 3e3;
var STEAM_ASK_MS = 18e5;
var STEAM_DONE_MS = 3e5;
var STEAM_DOWNLOAD = "steam-download-";
var STEAM_CLASSES = ["steam", "steamwebhelper"];
var FREERDP_CLASSES = [
	"xfreerdp3",
	"xfreerdp",
	"sdl-freerdp3",
	"sdl-freerdp"
];
var refuse = (message) => {
	throw new Error(message);
};
var fileSlug = (file) => {
	const slugged = basename(file).replace(/\.[a-z0-9]{1,8}$/i, "").toLowerCase().replaceAll(/[^a-z0-9._-]+/g, "-").replaceAll(/\.{2,}/g, ".").replaceAll(/^[^a-z0-9]+|-+$/g, "").slice(0, 60);
	return slugged === "" ? "app" : slugged;
};
var uniqueName = (taken, base) => {
	const free = (name) => name !== "steam" && !taken.has(name);
	if (free(base)) return base;
	for (let n = 2;; n++) {
		const candidate = `${base}-${n}`.slice(0, 64);
		if (free(candidate)) return candidate;
	}
};
var workspaceInstaller = (workspaceRoot, path) => {
	const type = extname(path).toLowerCase();
	if (!FILE_TYPES.includes(type)) return refuse(`Only ${FILE_TYPES.join(", ")} files install as Windows apps.`);
	const root = realpathSync(workspaceRoot);
	const named = resolve(root, path);
	if (!existsSync(named)) return refuse(`There is no file at ${path}.`);
	const real = realpathSync(named);
	if (!real.startsWith(`${root}${sep}`)) return refuse(`${path} is outside the workspace.`);
	if (!statSync(real).isFile()) return refuse(`${path} is not a file.`);
	return real;
};
var seq = 0;
var nextId = (prefix) => `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}`;
var createAppsSource = (deps) => {
	const { api, io, jobs, reader, desk } = deps;
	const steamAsks = /* @__PURE__ */ new Map();
	const steamDownloads = /* @__PURE__ */ new Map();
	let knownEnded = /* @__PURE__ */ new Set();
	const catalog = () => {
		const all = deps.recipes();
		const byId = (id) => all.find((recipe) => recipe.id === id);
		return {
			all,
			byId,
			ofPrefix: (item) => byId(item.catalogId) ?? byId(item.name),
			ofJob: (job) => byId(job.kind === "steam" ? "steam" : job.catalogId),
			ofSteamApp: (steamApp) => all.find((recipe) => windowsOf(recipe).steamApp === steamApp)
		};
	};
	const whereOf = (host) => host.screen ? "screen" : "desktop";
	const sandboxOnly = (place) => {
		if (place !== "sandbox") refuse("Windows apps from this source run in the sandbox only. Your own computers install them natively.");
	};
	const launch = async (tool, args, asked, match, context, options = {}) => {
		const host = await reader.hostFacts();
		const where = asked ?? whereOf(host);
		if (where === "screen" && !host.screen) return refuse("This sandbox may not draw on your screen now. Open it on the sandbox desktop instead.");
		const before = where === "desktop" && host.desktopRunning ? new Set((await desktopWindows(api)).map((window) => window.id)) : /* @__PURE__ */ new Set();
		const launched = spawnLaunch(io, api, {
			tool,
			args: [
				...args,
				where === "screen" ? "--screen" : "--desktop",
				...options.tail ?? []
			],
			logName: nextId("launch"),
			where,
			desktopRunning: host.desktopRunning
		});
		if (where === "desktop" && options.watch !== void 0) watchForWindow(api, {
			...options.watch,
			windowClasses: match.classes,
			resultsDir: await reader.localDir()
		});
		if (where === "screen") {
			const failure = await launched.failedWithin(deps.screenWaitMs ?? SCREEN_WAIT_MS);
			return failure === void 0 ? { opens: opensOf(where) } : refuse(`It closed as it opened${failure === "" ? "." : `: ${failure}`}`);
		}
		if (!host.desktopRunning) return { opens: opensOf(where) };
		const window = await waitForWindow(api, {
			...match,
			before
		}, {
			ms: deps.windowWaitMs ?? WINDOW_WAIT_MS,
			everyMs: deps.windowPollMs,
			signal: context.signal
		});
		return {
			opens: "browsers",
			...window === void 0 ? {} : { window }
		};
	};
	const steamAskJobs = (games, steamWindow) => {
		const now = Date.now();
		return [...steamAsks.values()].flatMap((ask) => {
			const game = games.find((one) => one.appId === ask.appId);
			if (game?.state === "installed" && ask.doneAt === void 0) ask.doneAt = new Date(now).toISOString();
			if (now - Date.parse(ask.doneAt ?? ask.startedAt) > (ask.doneAt === void 0 ? STEAM_ASK_MS : STEAM_DONE_MS)) {
				steamAsks.delete(ask.id);
				return [];
			}
			const base = {
				id: ask.id,
				op: "install",
				place: SANDBOX_PLACE,
				source: SOURCE,
				listing: ask.recipe.id,
				key: keyOf({
					kind: "steam-game",
					appId: ask.appId
				}),
				name: ask.recipe.name,
				mark: recipeMark(ask.recipe),
				fixable: false,
				startedAt: ask.startedAt,
				updatedAt: ask.doneAt ?? new Date(now).toISOString()
			};
			if (ask.doneAt !== void 0) return [{
				...base,
				phase: "done"
			}];
			if (game?.state === "updating") return [{
				...base,
				phase: "download",
				detail: "Steam is downloading it"
			}];
			return [{
				...base,
				phase: "waiting",
				detail: "Choose Install in Steam's window",
				...steamWindow === void 0 ? {} : { window: steamWindow }
			}];
		});
	};
	const steamDownloadJobs = (games, recipeOf) => {
		const asked = new Set([...steamAsks.values()].map((ask) => ask.appId));
		const downloading = games.filter((game) => game.state === "updating" && !asked.has(game.appId));
		for (const appId of steamDownloads.keys()) if (!downloading.some((game) => game.appId === appId)) steamDownloads.delete(appId);
		const now = (/* @__PURE__ */ new Date()).toISOString();
		return downloading.map((game) => {
			const startedAt = steamDownloads.get(game.appId) ?? now;
			steamDownloads.set(game.appId, startedAt);
			const { key, listing, name, mark } = installedSteamGame(game, recipeOf(game.appId), false, void 0, "screen");
			return {
				id: `${STEAM_DOWNLOAD}${game.appId}`,
				op: "install",
				place: SANDBOX_PLACE,
				source: SOURCE,
				...listing === void 0 ? {} : { listing },
				key,
				name,
				mark,
				phase: "download",
				detail: "Steam is downloading it",
				fixable: false,
				startedAt,
				updatedAt: now
			};
		});
	};
	const state = async (places) => {
		if (!places.some((place) => place.place === "sandbox")) return {
			listings: [],
			fits: [],
			installed: [],
			jobs: []
		};
		const jobList = await jobs.refresh();
		const ended = jobList.filter((job) => job.state !== "running").map((job) => job.id);
		if (ended.some((id) => !knownEnded.has(id))) reader.forget("list", "library", "games", "vm");
		knownEnded = new Set(ended);
		const [host, items, steam, vmDoctor, last, playing] = await Promise.all([
			reader.hostFacts(),
			reader.listItems(),
			reader.steam(),
			reader.vmDoctor(),
			reader.lastResults(),
			io.runningGames()
		]);
		const recipes = catalog();
		const shared = sharedResultsNow(api, io);
		const where = whereOf(host);
		const windows = (jobList.some((job) => job.state === "running" && job.phase === "installer" && job.interactive) || steamAsks.size > 0) && host.desktopRunning ? await desktopWindows(api) : [];
		const installerWindow = (job) => job.phase === "installer" && job.interactive && job.windowClass !== void 0 ? findAppWindow(windows, [job.windowClass], { title: recipes.ofJob(job)?.name })?.id : void 0;
		return {
			listings: [...recipes.all.map(listingOf), ...vmDoctor === void 0 ? [] : [vmListing()]],
			fits: [...recipes.all.map((recipe) => fitOf(recipe, localVerdict(recipe, host), shared[recipe.id])), ...vmDoctor === void 0 ? [] : [vmFit(vmDoctor)]],
			installed: [
				...items.map((item) => installedPrefix(item, recipes.ofPrefix(item), last.get(item.name), item.running?.where ?? where)),
				...steam.installed ? [installedSteam(recipes.byId("steam"), steam.running, last.get("steam"), where)] : [],
				...steam.games.map((game) => {
					const running = playing.some((one) => one.appId === game.appId);
					return installedSteamGame(game, recipes.ofSteamApp(game.appId), running, last.get(`steam-${game.appId}`), where);
				}),
				...(vmDoctor?.vms ?? []).flatMap((vm) => installedVm(vm, where) ?? [])
			],
			jobs: [
				...jobList.map((job) => jobOf(job, recipes.ofJob(job), installerWindow(job))),
				...steamAskJobs(steam.games, findAppWindow(windows, STEAM_CLASSES, { title: "Steam" })?.id),
				...steamDownloadJobs(steam.games, recipes.ofSteamApp)
			]
		};
	};
	const install = async (input) => {
		sandboxOnly(input.place);
		if (input.listing === "windows-vm") {
			const doctor = await reader.vmDoctor();
			if (doctor === void 0 || !doctor.ready.gpu && !doctor.ready.noGpu) return refuse(doctor === void 0 ? "The VM's doctor did not answer." : vmFit(doctor).note ?? "This sandbox cannot run a virtual machine.");
			if (doctor.vms.some((vm) => vm.name === "windows" && vm.state !== "missing")) return refuse("The Windows VM is already here.");
			const job = jobs.start({
				kind: "vm-create",
				name: VM_NAME,
				title: "Windows VM",
				color: "#0078d4",
				tool: "winvm",
				args: ["create", ...doctor.ready.gpu ? [] : ["--no-gpu"]]
			});
			reader.forget("vm");
			return jobOf(job, void 0);
		}
		const recipe = catalog().byId(input.listing);
		if (recipe === void 0) return refuse(`"${input.listing}" is not in the Windows apps catalog.`);
		const host = await reader.hostFacts();
		const local = localVerdict(recipe, host);
		if (local.level === "blocked") return refuse(noteOf(recipe, local) ?? `${recipe.name} cannot run in this sandbox.`);
		const { color } = recipe.mark;
		if (isSteamClient(recipe)) {
			if ((await reader.steam()).installed) return refuse("Steam is already installed.");
			return jobOf(jobs.start({
				kind: "steam",
				name: "steam",
				title: "Install Steam",
				color,
				catalogId: recipe.id,
				tool: "games",
				args: ["steam", "--install-only"]
			}), recipe);
		}
		const { runs, steamApp, installer } = windowsOf(recipe);
		if (runs === "steam" && steamApp !== void 0) return installThroughSteam(recipe, steamApp, host);
		if (runs !== "wine" || installer === void 0) return refuse(`${recipe.name} has no installer this sandbox can run.`);
		return jobOf(jobs.start({
			kind: "install",
			name: recipe.id,
			title: `Install ${recipe.name}`,
			color,
			catalogId: recipe.id,
			tool: "winapp",
			args: ["get", recipe.id]
		}), recipe);
	};
	const installThroughSteam = async (recipe, appId, host) => {
		const steam = await reader.steam();
		if (!steam.installed) return refuse(`${recipe.name} installs through Steam: install Steam first.`);
		if (steam.games.some((game) => game.appId === appId)) return refuse(`Steam already has ${recipe.name}.`);
		const where = whereOf(host);
		spawnLaunch(io, api, {
			tool: "games",
			args: [
				"steam",
				where === "screen" ? "--screen" : "--desktop",
				"--",
				`steam://install/${appId}`
			],
			logName: nextId("launch"),
			where,
			desktopRunning: host.desktopRunning
		});
		reader.forget("games", "library");
		const ask = {
			id: nextId(`steam-game-${appId}`),
			appId,
			recipe,
			startedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		steamAsks.set(ask.id, ask);
		return steamAskJobs(steam.games, void 0).find((one) => one.id === ask.id) ?? refuse("Steam did not take the install.");
	};
	const installFile = async (input) => {
		sandboxOnly(input.place);
		const file = workspaceInstaller(api.workspaceRoot, input.path);
		const name = uniqueName(new Set((await reader.listItems()).map((item) => item.name)), fileSlug(file));
		const job = jobs.start({
			kind: "install",
			name,
			title: `Install ${name}`,
			color: fallbackMark(name).color,
			tool: "winapp",
			args: [
				"install",
				name,
				file
			]
		});
		reader.forget("list");
		return jobOf(job, void 0);
	};
	const refOf = (key) => parseKey(key) ?? refuse("Nothing by that key is installed from this source.");
	const open = async (input, context) => {
		const ref = refOf(input.key);
		switch (ref.kind) {
			case "app": {
				const item = (await reader.listItems()).find((one) => one.name === ref.name);
				if (item === void 0) return refuse(`No Windows app "${ref.name}" is installed.`);
				if (item.entries.length === 0) return refuse("Its installer left nothing to open.");
				const runId = nextId("run");
				const title = catalog().ofPrefix(item)?.name ?? item.entries[0]?.name;
				reader.forget("list");
				return launch("winapp", [
					"run",
					ref.name,
					"--run-id",
					runId
				], input.where, {
					classes: windowClassesOf(item.entries),
					title
				}, context, { watch: {
					runId,
					app: ref.name
				} });
			}
			case "steam":
				if (!(await reader.steam()).installed) return refuse("Steam is not installed.");
				reader.forget("games");
				return launch("games", ["steam"], input.where, {
					classes: STEAM_CLASSES,
					title: "Steam"
				}, context);
			case "steam-game": {
				const host = await reader.hostFacts();
				const where = input.where ?? (host.gpuRun && !host.screenGpu ? "desktop" : whereOf(host));
				if (where === "screen" ? !host.screenGpu : !host.gpuRun) return refuse(where === "screen" ? "Games need a GPU, and your screen is not drawn on one here." : "Games need a GPU, and this sandbox has none.");
				const game = (await reader.steam()).games.find((one) => one.appId === ref.appId);
				if (game === void 0) return refuse("Steam does not have that game installed.");
				return launch("games", [
					"play",
					String(ref.appId),
					"--run-id",
					nextId("run")
				], where, {
					classes: [],
					title: game.name
				}, context);
			}
			case "vm": {
				const vm = (await reader.vmDoctor())?.vms.find((one) => one.name === ref.name);
				if (vm === void 0 || vm.state !== "running" && vm.state !== "stopped") return refuse("That Windows VM is not here.");
				if (vm.state === "stopped" && await cliRun(io, api, "winvm", [
					"start",
					"--name",
					ref.name
				]) !== 0) return refuse("The Windows VM would not start. Fix looks into why.");
				reader.forget("vm");
				return launch("winvm", [
					"display",
					"--name",
					ref.name
				], input.where, {
					classes: FREERDP_CLASSES,
					title: "FreeRDP"
				}, context);
			}
		}
	};
	const remove = async (input) => {
		const ref = refOf(input.key);
		const startedAt = (/* @__PURE__ */ new Date()).toISOString();
		const removed = (name, mark, listing) => ({
			id: nextId("remove"),
			op: "remove",
			place: SANDBOX_PLACE,
			source: SOURCE,
			...listing === void 0 ? {} : { listing },
			key: input.key,
			name,
			mark,
			phase: "done",
			fixable: false,
			startedAt,
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		});
		switch (ref.kind) {
			case "app": {
				const item = (await reader.listItems()).find((one) => one.name === ref.name);
				if (item === void 0) return refuse(`No Windows app "${ref.name}" is installed.`);
				const recipe = catalog().ofPrefix(item);
				if (await cliRun(io, api, "winapp", [
					"remove",
					ref.name,
					"--yes"
				]) !== 0) return refuse(`winapp could not remove "${ref.name}".`);
				reader.forget("list");
				return removed(recipe?.name ?? item.entries[0]?.name ?? ref.name, recipe === void 0 ? fallbackMark(ref.name) : recipeMark(recipe), recipe?.id);
			}
			case "vm":
				if (await cliRun(io, api, "winvm", [
					"remove",
					"--name",
					ref.name
				]) !== 0) return refuse("winvm could not remove the VM.");
				reader.forget("vm");
				return removed("Windows VM", markOf("#0078d4"), VM_LISTING);
			case "steam": return refuse("Steam stays: its folder holds every game it installed.");
			case "steam-game": return refuse("Uninstall Steam games in Steam itself.");
		}
	};
	const cancel = async (input) => {
		if (steamAsks.delete(input.id)) return;
		if (input.id.startsWith(STEAM_DOWNLOAD)) return refuse("Steam downloads it: pause it or take it out in Steam.");
		if (!jobs.hasId(input.id)) return refuse("No job by that id is here.");
		await jobs.refresh();
		if (jobs.find(input.id)?.state === "running") await jobs.cancel(input.id);
		else await jobs.dismiss(input.id);
		reader.forget("list", "vm");
	};
	const fix = async (input, { caller }) => {
		const start = (subject) => startFix({
			api,
			io,
			desk
		}, subject, {
			as: caller,
			...askedOf(input)
		});
		if ("job" in input) {
			await jobs.refresh();
			const job = jobs.find(input.job.id) ?? refuse("No job by that id is here.");
			const recipe = catalog().ofJob(job);
			return start({
				what: `The install of ${recipe === void 0 ? `"${job.name}"` : `the Windows app "${recipe.name}"`} (prefix "${job.name}"${recipe === void 0 ? "" : `, app recipe ${recipe.id}`})`,
				name: job.name,
				title: `Fix ${recipe?.name ?? job.name}`,
				how: job.kind === "install" ? PREFIX_HOW : "Use the windows-apps CLIs in this workspace (winapp, games, winvm under the extension's bin/): diagnose with their doctors, then retry what the job ran.",
				recipe,
				job,
				logTail: jobs.logTail(job.id),
				last: (await reader.lastResults()).get(job.name)
			});
		}
		const ref = refOf(input.key);
		const last = await reader.lastResults();
		switch (ref.kind) {
			case "app": {
				const item = (await reader.listItems()).find((one) => one.name === ref.name) ?? refuse(`No Windows app "${ref.name}" is installed.`);
				const recipe = catalog().ofPrefix(item);
				const latest = (await jobs.refresh()).filter((job) => job.name === ref.name || recipe !== void 0 && job.catalogId === recipe.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
				return start({
					what: `The Windows app "${recipe?.name ?? item.entries[0]?.name ?? ref.name}" (prefix "${ref.name}"${recipe === void 0 ? "" : `, app recipe ${recipe.id}`})`,
					name: ref.name,
					title: `Fix ${recipe?.name ?? ref.name}`,
					how: PREFIX_HOW,
					recipe,
					job: latest,
					logTail: latest === void 0 ? void 0 : jobs.logTail(latest.id),
					last: last.get(ref.name)
				});
			}
			case "steam": return start({
				what: "Steam",
				name: "steam",
				title: "Fix Steam",
				how: "Use `games doctor`, then `games steam` to open it; Steam's own logs are under .intentic/local/windows-apps/steam.",
				recipe: catalog().byId("steam")
			});
			case "steam-game": {
				const game = (await reader.steam()).games.find((one) => one.appId === ref.appId);
				const recipe = catalog().ofSteamApp(ref.appId);
				return start({
					what: `The Steam game "${game?.name ?? recipe?.name ?? ref.appId}" (app id ${ref.appId})`,
					name: `steam-${ref.appId}`,
					title: `Fix ${game?.name ?? recipe?.name ?? `Steam game ${ref.appId}`}`,
					how: `Use \`games doctor\` and \`games play ${ref.appId}\`; Proton's log for it goes where PROTON_LOG points, and protonfixes take effect through its umu id.`,
					recipe,
					last: last.get(`steam-${ref.appId}`)
				});
			}
			case "vm": return start({
				what: `The Windows VM "${ref.name}"`,
				name: `vm-${ref.name}`,
				title: "Fix the Windows VM",
				how: `Use \`winvm doctor\`, \`winvm status --name ${ref.name}\` and \`winvm logs --name ${ref.name}\`, then \`winvm display\` to check it shows.`
			});
		}
	};
	return {
		state,
		install,
		installFile,
		open,
		remove,
		cancel,
		fix
	};
};
// src/server/jobs.ts
var TERMINAL = /* @__PURE__ */ new Set(["done", "failed"]);
var DONE_KEPT_MS = 3e5;
var FAILED_KEPT_MS = 6048e5;
var JOB_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
var pidAlive = (pid) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
};
var Jobs = class {
	api;
	io;
	dir;
	jobs = /* @__PURE__ */ new Map();
	pending = /* @__PURE__ */ new Set();
	seq = 0;
	onChange;
	constructor(api, io) {
		this.api = api;
		this.io = io;
		this.dir = join(api.stateDir, "jobs");
		try {
			mkdirSync(this.dir, { recursive: true });
		} catch (error) {
			api.log(`jobs: could not create ${this.dir}: ${errorMessage(error)}`);
		}
	}
	metaPath(id) {
		return join(this.dir, `${id}.meta.json`);
	}
	statusPath(id) {
		return join(this.dir, `${id}.json`);
	}
	logPath(id) {
		return join(this.dir, `${id}.log`);
	}
	readMeta(id) {
		try {
			const raw = JSON.parse(readFileSync(this.metaPath(id), "utf8"));
			if (typeof raw !== "object" || raw === null) return;
			const meta = raw;
			if (typeof meta["id"] !== "string" || typeof meta["kind"] !== "string" || typeof meta["name"] !== "string") return;
			return {
				id: meta["id"],
				kind: meta["kind"],
				name: meta["name"],
				title: typeof meta["title"] === "string" ? meta["title"] : meta["name"],
				color: typeof meta["color"] === "string" ? meta["color"] : "#888888",
				catalogId: typeof meta["catalogId"] === "string" ? meta["catalogId"] : void 0,
				pid: typeof meta["pid"] === "number" ? meta["pid"] : void 0,
				startedAt: typeof meta["startedAt"] === "string" ? meta["startedAt"] : void 0
			};
		} catch {
			return;
		}
	}
	start(spec) {
		const id = `${spec.kind}-${spec.name.replaceAll(/[^a-zA-Z0-9._-]/g, "-").slice(0, 40)}-${Date.now().toString(36)}${(this.seq++).toString(36)}`;
		const statusPath = this.statusPath(id);
		const spawned = spawnDetached(this.io, this.api, {
			file: process.execPath,
			args: [
				cliPath(this.api.extensionDir, spec.tool),
				...spec.args,
				"--status",
				statusPath
			],
			logPath: this.logPath(id)
		});
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const meta = {
			id,
			kind: spec.kind,
			name: spec.name,
			title: spec.title,
			color: spec.color,
			catalogId: spec.catalogId,
			pid: spawned,
			startedAt: now
		};
		try {
			writeFileSync(this.metaPath(id), JSON.stringify(meta));
		} catch (error) {
			this.api.log(`jobs: could not write meta for ${id}: ${errorMessage(error)}`);
		}
		if (spawned === void 0) writeFileSync(statusPath, JSON.stringify({
			pid: 0,
			name: spec.name,
			phase: "failed",
			startedAt: (/* @__PURE__ */ new Date()).toISOString(),
			updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
			exitCode: 1,
			error: "the command could not be started"
		}));
		const job = {
			id,
			kind: spec.kind,
			name: spec.name,
			title: spec.title,
			color: spec.color,
			...spec.catalogId === void 0 ? {} : { catalogId: spec.catalogId },
			phase: "queued",
			interactive: false,
			startedAt: now,
			updatedAt: now,
			state: "running"
		};
		this.jobs.set(id, job);
		this.pending.add(id);
		this.onChange?.();
		return job;
	}
	async refresh() {
		let names;
		try {
			names = readdirSync(this.dir);
		} catch {
			return this.list();
		}
		const seen = /* @__PURE__ */ new Set();
		for (const file of names) {
			if (!file.endsWith(".json") || file.endsWith(".meta.json")) continue;
			const id = file.slice(0, -5);
			seen.add(id);
			const statusPath = join(this.dir, file);
			let raw;
			try {
				raw = JSON.parse(readFileSync(statusPath, "utf8"));
			} catch {
				continue;
			}
			const parsed = JobStatusFileSchema.safeParse(raw);
			if (!parsed.success) continue;
			const status = parsed.data;
			const meta = this.readMeta(id);
			let phase = status.phase;
			let error = status.error;
			let state = TERMINAL.has(phase) ? phase === "done" ? "done" : "failed" : "running";
			if (!TERMINAL.has(phase) && !pidAlive(status.pid)) {
				phase = "failed";
				error = "stopped unexpectedly";
				state = "failed";
				try {
					writeFileSync(statusPath, JSON.stringify({
						...status,
						phase,
						error,
						updatedAt: (/* @__PURE__ */ new Date()).toISOString()
					}));
				} catch {}
			}
			const job = {
				id,
				kind: meta?.kind ?? "install",
				name: status.name || meta?.name || id,
				title: meta?.title ?? status.name ?? id,
				color: meta?.color ?? "#888888",
				...meta?.catalogId === void 0 ? {} : { catalogId: meta.catalogId },
				phase,
				...status.progress === void 0 ? {} : { progress: status.progress },
				interactive: status.interactive,
				...status.windowClass === void 0 ? {} : { windowClass: status.windowClass },
				startedAt: status.startedAt,
				updatedAt: status.updatedAt,
				state,
				...error === void 0 ? {} : { error }
			};
			const checked = JobSchema.safeParse(job);
			if (checked.success) {
				this.jobs.set(id, checked.data);
				this.pending.delete(id);
			}
		}
		for (const file of names) {
			if (!file.endsWith(".meta.json") || seen.has(file.slice(0, -10))) continue;
			const id = file.slice(0, -10);
			const meta = this.readMeta(id);
			if (meta === void 0) continue;
			seen.add(id);
			this.pending.delete(id);
			if (meta.pid !== void 0 && pidAlive(meta.pid)) {
				const now = (/* @__PURE__ */ new Date()).toISOString();
				this.jobs.set(id, {
					id,
					kind: meta.kind,
					name: meta.name,
					title: meta.title,
					color: meta.color,
					...meta.catalogId === void 0 ? {} : { catalogId: meta.catalogId },
					phase: "queued",
					interactive: false,
					startedAt: meta.startedAt ?? now,
					updatedAt: now,
					state: "running"
				});
				continue;
			}
			const now = (/* @__PURE__ */ new Date()).toISOString();
			try {
				writeFileSync(this.statusPath(id), JSON.stringify({
					pid: meta.pid ?? 0,
					name: meta.name,
					phase: "failed",
					startedAt: meta.startedAt ?? now,
					updatedAt: now,
					exitCode: 1,
					error: "stopped unexpectedly"
				}));
			} catch {}
			this.jobs.set(id, {
				id,
				kind: meta.kind,
				name: meta.name,
				title: meta.title,
				color: meta.color,
				...meta.catalogId === void 0 ? {} : { catalogId: meta.catalogId },
				phase: "failed",
				interactive: false,
				startedAt: meta.startedAt ?? now,
				updatedAt: now,
				state: "failed",
				error: "stopped unexpectedly"
			});
		}
		for (const id of [...this.jobs.keys()]) if (!seen.has(id) && !this.pending.has(id)) this.jobs.delete(id);
		this.prune();
		this.onChange?.();
		return this.list();
	}
	prune(now = Date.now()) {
		for (const job of this.jobs.values()) {
			const age = now - Date.parse(job.updatedAt);
			if (job.state === "done" && age > DONE_KEPT_MS || job.state === "failed" && age > FAILED_KEPT_MS) {
				this.forgetFiles(job.id);
				this.jobs.delete(job.id);
			}
		}
	}
	list() {
		return [...this.jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
	}
	running() {
		return this.list().some((job) => job.state === "running");
	}
	find(id) {
		return this.jobs.get(id);
	}
	async cancel(id) {
		const status = this.readStatus(id);
		const meta = this.readMeta(id);
		const pid = status !== void 0 && !TERMINAL.has(status.phase) ? status.pid : meta?.pid;
		const alive = status !== void 0 ? !TERMINAL.has(status.phase) : true;
		if (pid !== void 0 && alive && pidAlive(pid)) try {
			process.kill(-pid, "SIGKILL");
		} catch {
			try {
				process.kill(pid, "SIGKILL");
			} catch {}
		}
		if (meta?.kind === "install" && status?.phase !== "done") await cliRun(this.io, this.api, "winapp", [
			"remove",
			meta.name,
			"--yes"
		], 6e4);
		this.forgetFiles(id);
		this.pending.delete(id);
		await this.refresh();
		return true;
	}
	async dismiss(id) {
		const job = this.find(id);
		if (job !== void 0 && job.state === "running") return false;
		this.forgetFiles(id);
		this.jobs.delete(id);
		this.pending.delete(id);
		this.onChange?.();
		return true;
	}
	readStatus(id) {
		try {
			const parsed = JobStatusFileSchema.safeParse(JSON.parse(readFileSync(this.statusPath(id), "utf8")));
			return parsed.success ? parsed.data : void 0;
		} catch {
			return;
		}
	}
	forgetFiles(id) {
		for (const suffix of [
			".json",
			".meta.json",
			".log"
		]) try {
			rmSync(join(this.dir, `${id}${suffix}`), { force: true });
		} catch {}
	}
	logTail(id, bytes = 24e3) {
		try {
			const text = readFileSync(this.logPath(id), "utf8");
			return text.length <= bytes ? text : text.slice(-bytes);
		} catch {
			return "";
		}
	}
	hasId(id) {
		if (!JOB_ID.test(id)) return false;
		return existsSync(this.statusPath(id)) || existsSync(this.metaPath(id)) || this.jobs.has(id);
	}
};
// src/server/reports.ts
var REPORT_INTERVAL_MS = 6e5;
var COMPAT_REPORT_MAX_RECORDS = 500;
var WINE_MAX = 32;
var foldRecords = (lines, carriedWindowIds = []) => {
	const windowRunIds = [...carriedWindowIds];
	const windowSeen = new Set(windowRunIds);
	const rating = /* @__PURE__ */ new Map();
	const runs = [];
	for (const line of lines) {
		if (line.op === "window") {
			if (!windowSeen.has(line.runId)) {
				windowSeen.add(line.runId);
				windowRunIds.push(line.runId);
			}
			continue;
		}
		if (line.op === "rating") {
			if (line.catalogId !== void 0) rating.set(line.catalogId, line.value);
			continue;
		}
		if (line.op === "unrate") {
			if (line.catalogId !== void 0) rating.delete(line.catalogId);
			continue;
		}
		if (line.catalogId === void 0) continue;
		runs.push({
			line,
			catalogId: line.catalogId
		});
	}
	return {
		records: runs.map(({ line, catalogId }) => {
			const value = rating.get(catalogId);
			return {
				catalogId,
				op: line.op,
				tier: line.tier,
				host: line.host,
				...line.wine === void 0 ? {} : { wine: line.wine.slice(0, WINE_MAX) },
				ok: line.exitCode === 0 && (line.op === "install" || windowSeen.has(line.runId)),
				...value === void 0 ? {} : { rating: value }
			};
		}),
		windowRunIds: windowRunIds.slice(-1e3)
	};
};
var batchOf = (read) => {
	let reported = 0;
	for (const [index, line] of read.lines.entries()) if ((line.op === "install" || line.op === "run") && line.catalogId !== void 0 && ++reported > COMPAT_REPORT_MAX_RECORDS) return {
		lines: read.lines.slice(0, index),
		offset: read.ends[index - 1] ?? read.offset
	};
	return {
		lines: [...read.lines],
		offset: read.offset
	};
};
var CursorSchema = object({
	offset: number().int().nonnegative(),
	windowRunIds: array(string()).default([])
});
var emptyCursor = () => ({
	offset: 0,
	windowRunIds: []
});
var CompatReports = class {
	api;
	io;
	state;
	document;
	version;
	timer;
	listening;
	ticking = false;
	constructor(api, io, state) {
		this.api = api;
		this.io = io;
		this.state = state;
		this.document = api.document("compat-reports.json", {
			parse: (raw) => {
				const parsed = CursorSchema.safeParse(raw);
				return parsed.success ? parsed.data : void 0;
			},
			fallback: emptyCursor
		});
		this.version = this.readVersion();
	}
	readVersion() {
		try {
			const manifest = JSON.parse(readFileSync(join(this.api.extensionDir, "intentic-extension.json"), "utf8"));
			return typeof manifest.version === "string" ? manifest.version : "0.0.0";
		} catch {
			return "0.0.0";
		}
	}
	async enabled() {
		try {
			return (await this.api.settings.get())["shareResults"] === true;
		} catch (error) {
			this.api.log(`shareResults setting: ${error instanceof Error ? error.message : String(error)}`);
			return false;
		}
	}
	async tick() {
		if (this.ticking || !await this.enabled()) return;
		this.ticking = true;
		try {
			const dir = await this.state.localDir();
			const cursor = await this.document.read();
			const { lines, offset } = batchOf(readResultLinesSince(dir, cursor.offset));
			const folded = foldRecords(lines, cursor.windowRunIds);
			if (folded.records.length === 0) {
				if (offset !== cursor.offset || folded.windowRunIds.length !== cursor.windowRunIds.length) await this.document.update(() => ({
					offset,
					windowRunIds: folded.windowRunIds
				}));
				return;
			}
			const payload = {
				v: 1,
				extension: "intentic.windows-apps",
				version: this.version,
				records: folded.records
			};
			try {
				const signed = await this.api.identity.sign("compat-report", payload);
				const response = await this.io.fetch(`${compatBase()}/compat/reports`, {
					method: "POST",
					headers: {
						"content-type": "application/json",
						accept: "application/json"
					},
					body: JSON.stringify({
						payload,
						signed
					}),
					signal: AbortSignal.timeout(15e3)
				});
				if (!response.ok) {
					this.api.log(`compat/reports: HTTP ${response.status}; the batch stays for the next tick`);
					return;
				}
			} catch (error) {
				this.api.log(`compat/reports: ${error instanceof Error ? error.message : String(error)}; the batch stays for the next tick`);
				return;
			}
			await this.document.update(() => ({
				offset,
				windowRunIds: folded.windowRunIds
			}));
		} finally {
			this.ticking = false;
		}
	}
	start() {
		this.tick().catch((error) => this.api.log(`compat reports: ${error instanceof Error ? error.message : String(error)}`));
		this.timer = setInterval(() => {
			this.tick().catch((error) => this.api.log(`compat reports: ${error instanceof Error ? error.message : String(error)}`));
		}, REPORT_INTERVAL_MS);
		this.timer.unref?.();
		this.listening = this.api.settings.onDidChange((keys) => {
			if (keys.includes("shareResults")) this.tick().catch((error) => this.api.log(`compat reports: ${error instanceof Error ? error.message : String(error)}`));
		});
	}
	stop() {
		if (this.timer !== void 0) {
			clearInterval(this.timer);
			this.timer = void 0;
		}
		this.listening?.dispose();
		this.listening = void 0;
	}
};
// src/server/server.ts
var JOB_WATCH_MS = 1e4;
var activateServer = (api, _context, io = defaultIO()) => {
	const jobs = new Jobs(api, io);
	const reader = new StateReader(api, io, jobs);
	const reports = new CompatReports(api, io, reader);
	let hold;
	let watching;
	const release = () => {
		hold?.dispose();
		hold = void 0;
		clearInterval(watching);
		watching = void 0;
	};
	const syncHold = () => {
		const running = jobs.running();
		if (running && hold === void 0) {
			try {
				hold = api.work.hold("windows-apps");
			} catch (error) {
				api.log(`work.hold: ${errorMessage(error)}`);
			}
			watching ??= setInterval(() => void jobs.refresh().catch((error) => api.log(`jobs: ${errorMessage(error)}`)), JOB_WATCH_MS);
			watching.unref?.();
		} else if (!running && (hold !== void 0 || watching !== void 0)) release();
	};
	jobs.onChange = syncHold;
	jobs.refresh().catch((error) => api.log(`jobs: ${errorMessage(error)}`));
	reader.hostFacts().catch((error) => api.log(`doctors: ${errorMessage(error)}`));
	reports.start();
	const playing = holdWhilePlaying(api, io, reader);
	const desk = api.problems.source({ job: FIX_ROLE });
	const served = api.apps?.serve(createAppsSource({
		api,
		io,
		jobs,
		reader,
		desk,
		recipes: () => loadRecipes(api)
	}));
	return { deactivate: () => {
		served?.dispose();
		desk.dispose();
		reports.stop();
		playing.dispose();
		release();
	} };
};
export { activateServer };
