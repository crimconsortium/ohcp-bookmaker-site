import { TypstDefaultParams, kObject, } from './internal.types.mjs';
import { RenderView } from './render/canvas/view.mjs';
import { LazyWasmModule } from './wasm.mjs';
import { buildComponent } from './init.mjs';
import { TypstDomDocument } from './dom.mjs';
/**
 * The session of a Typst document.
 * @property {string} backgroundColor - The background color of the Typst
 * document.
 * @property {number} pixelPerPt - The pixel per point scale up the image.
 *
 */
export class RenderSession {
    plugin;
    /**
     * @internal
     */
    [kObject];
    /**
     * @internal
     */
    constructor(
    /**
     * @internal
     */
    plugin, o) {
        this.plugin = plugin;
        this[kObject] = o;
    }
    /**
     * @deprecated set in {@link RenderToCanvasOptions} instead
     *
     * Set the background color of the Typst document.
     * @param {string} t - The background color in format of `^#?[0-9a-f]{6}$`
     *
     * Note: Default to `#ffffff`.
     *
     * Note: Only available in canvas rendering mode.
     */
    set backgroundColor(t) {
        if (t !== undefined) {
            this[kObject].background_color = t;
        }
    }
    /**
     * Get the background color of the Typst document.
     *
     * Note: Default to `#ffffff`.
     *
     * Note: Only available in canvas rendering mode.
     */
    get backgroundColor() {
        return this[kObject].background_color;
    }
    /**
     * Set the pixel per point scale up the canvas panel.
     *
     * Note: Default to `3`.
     *
     * Note: Only available in canvas rendering mode.
     */
    set pixelPerPt(t) {
        if (t !== undefined) {
            this[kObject].pixel_per_pt = t;
        }
    }
    /**
     * @deprecated set in {@link RenderToCanvasOptions} instead
     *
     * Get the pixel per point scale up the canvas panel.
     *
     * Note: Default to `3`.
     *
     * Note: Only available in canvas rendering mode.
     */
    get pixelPerPt() {
        return this[kObject].pixel_per_pt;
    }
    /**
     * Reset state
     */
    reset() {
        this.plugin.resetSession(this);
    }
    /**
     * @deprecated
     * use {@link docWidth} instead
     */
    get doc_width() {
        return this[kObject].doc_width;
    }
    get docWidth() {
        return this[kObject].doc_width;
    }
    /**
     * @deprecated
     * use {@link docHeight} instead
     */
    get doc_height() {
        return this[kObject].doc_height;
    }
    get docHeight() {
        return this[kObject].doc_height;
    }
    retrievePagesInfo() {
        const pages_info = this[kObject].pages_info;
        const pageInfos = [];
        const pageCount = pages_info.page_count;
        for (let i = 0; i < pageCount; i++) {
            const pageAst = pages_info.page(i);
            pageInfos.push({
                pageOffset: pageAst.page_off,
                width: pageAst.width_pt,
                height: pageAst.height_pt,
            });
        }
        return pageInfos;
    }
    getSourceLoc(path) {
        return this[kObject].source_span(path);
    }
    /**
     * See {@link TypstRenderer#renderSvg} for more details.
     */
    renderSvg(options) {
        return this.plugin.renderSvg({
            renderSession: this,
            ...options,
        });
    }
    /**
     * See {@link TypstRenderer#renderToSvg} for more details.
     */
    renderToSvg(options) {
        return this.plugin.renderToSvg({
            renderSession: this,
            ...options,
        });
    }
    /**
     * See {@link TypstRenderer#renderCanvas} for more details.
     */
    renderCanvas(options) {
        return this.plugin.renderCanvas({
            renderSession: this,
            ...options,
        });
    }
    /**
     * See {@link TypstRenderer#hitCanvasPageBound} for more details.
     */
    hitCanvasPageBound(options) {
        return this.plugin.hitCanvasPageBound({
            renderSession: this,
            ...options,
        });
    }
    /**
     * See {@link TypstRenderer#manipulateData} for more details.
     */
    manipulateData(opts) {
        this.plugin.manipulateData({
            renderSession: this,
            ...opts,
        });
    }
    /**
     * See {@link TypstRenderer#renderSvgDiff} for more details.
     */
    renderSvgDiff(opts) {
        return this.plugin.renderSvgDiff({
            renderSession: this,
            ...opts,
        });
    }
    /**
     * @deprecated
     * use {@link getSourceLoc} instead
     */
    get_source_loc(path) {
        return this[kObject].source_span(path);
    }
    /**
     * @deprecated
     * use {@link renderSvgDiff} instead
     */
    render_in_window(rect_lo_x, rect_lo_y, rect_hi_x, rect_hi_y) {
        return this[kObject].render_in_window(rect_lo_x, rect_lo_y, rect_hi_x, rect_hi_y);
    }
    /**
     * @deprecated
     * use {@link manipulateData} instead
     */
    merge_delta(data) {
        this.plugin.manipulateData({
            renderSession: this,
            action: 'merge',
            data,
        });
    }
}
/**
 * @internal
 */
var ManageStatus;
(function (ManageStatus) {
    ManageStatus[ManageStatus["Delete"] = 0] = "Delete";
    ManageStatus[ManageStatus["New"] = 1] = "New";
    ManageStatus[ManageStatus["Update"] = 2] = "Update";
})(ManageStatus || (ManageStatus = {}));
export class TypstWorker {
    plugin;
    /**
     * @internal
     */
    [kObject];
    /**
     * @internal
     */
    constructor(
    /**
     * @internal
     */
    plugin, o) {
        this.plugin = plugin;
        this[kObject] = o;
    }
    /**
     * See {@link TypstRenderer#manipulateData} for more details.
     */
    manipulateData(action, data) {
        return this[kObject].manipulate_data(action, data);
    }
    /**
     * @internal
     */
    managedCanvasElemList = new Map();
    /**
     * @internal
     */
    canvasCounter = Math.random();
    /**
     * You must submit all canvas in pages to ensure synchronization with the background worker
     *
     * See {@link TypstRenderer#renderCanvas} for more details.
     */
    renderCanvas(canvasElemList) {
        const m = this.managedCanvasElemList;
        for (const [_, elem] of m) {
            elem[0] = ManageStatus.Delete;
        }
        for (const elem of canvasElemList) {
            const canvas = elem.canvas;
            let elemId = canvas.dataset.manageId;
            let action = ManageStatus.Update;
            if (!elemId) {
                elemId = this.canvasCounter.toFixed(5);
                this.canvasCounter += 1;
                canvas.dataset.manageId = elemId;
                action = ManageStatus.New;
            }
            let prev = m.get(elemId);
            if (prev && prev[0] !== ManageStatus.Delete) {
                throw new Error('cannot update a canvas for two times in batch');
            }
            m.set(elemId, [action, { ...elem }]);
        }
        const entries = Array.from(m.entries());
        const actions = new Uint8Array(entries.length);
        const elements = new Array(entries.length);
        const options = entries.map(([key, [action, elem]], index) => {
            if (!action) {
                m.delete(key);
            }
            actions[index] = action;
            elements[index] = elem.canvas;
            return this.plugin.canvasOptionsToRust(elem);
        });
        return this[kObject].render_canvas(actions, elements, options);
    }
    async retrievePagesInfo() {
        const pages_info = await this[kObject].get_pages_info();
        console.log(pages_info);
        const pageInfos = [];
        const pageCount = pages_info.page_count;
        for (let i = 0; i < pageCount; i++) {
            const pageAst = pages_info.page(i);
            pageInfos.push({
                pageOffset: pageAst.page_off,
                width: pageAst.width_pt,
                height: pageAst.height_pt,
            });
        }
        return pageInfos;
    }
}
const gRendererModule = (module) => new LazyWasmModule(async (bin) => {
    return await module.default(bin);
});
/**
 * create a Typst renderer.
 * @returns {TypstRenderer} - The Typst renderer.
 * @example
 * ```typescript
 * import { createTypstRenderer } from 'typst';
 * const renderer = createTypstRenderer();
 * await renderer.init();
 * await renderer.render({
 *   container: document.getElementById('container'),
 *   artifactContent: '{ ... }',
 * });
 * ```
 */
export function createTypstRenderer() {
    return new TypstRendererDriver();
}
export async function rendererBuildInfo() {
    const renderModule = await import('@myriaddreamin/typst-ts-renderer');
    return renderModule.renderer_build_info();
}
let warnOnceCanvasSet = true;
/** @internal */
export class TypstRendererDriver {
    renderer;
    rendererJs;
    constructor() { }
    async init(options) {
        this.rendererJs = await (options?.getWrapper?.() || import('@myriaddreamin/typst-ts-renderer'));
        const TypstRendererBuilder = this.rendererJs.TypstRendererBuilder;
        this.renderer = await buildComponent(options, gRendererModule(this.rendererJs), TypstRendererBuilder, {});
    }
    loadGlyphPack(_pack) {
        // this.renderer.load_glyph_pack(pack);
        return Promise.resolve();
    }
    createOptionsToRust(options) {
        const rustOptions = new this.rendererJs.CreateSessionOptions();
        if (options.format !== undefined) {
            rustOptions.format = options.format;
        }
        if (options.artifactContent !== undefined) {
            rustOptions.artifact_content = options.artifactContent;
        }
        return rustOptions;
    }
    canvasOptionsToRust(options) {
        const rustOptions = new this.rendererJs.RenderPageImageOptions();
        if (options.pageOffset === undefined) {
            throw new Error('pageOffset is required in reflexo v0.5.0');
        }
        else {
            rustOptions.page_off = options.pageOffset;
        }
        if (options.cacheKey !== undefined) {
            rustOptions.cache_key = options.cacheKey;
        }
        if (options.window !== undefined) {
            rustOptions.window_lo_x = options.window.lo.x;
            rustOptions.window_lo_y = options.window.lo.y;
            rustOptions.window_hi_x = options.window.hi.x;
            rustOptions.window_hi_y = options.window.hi.y;
        }
        if (options.backgroundColor !== undefined) {
            rustOptions.background_color = options.backgroundColor;
        }
        if (options.pixelPerPt !== undefined) {
            rustOptions.pixel_per_pt = options.pixelPerPt;
        }
        if (options.dataSelection !== undefined) {
            let encoded = 0;
            if (options.dataSelection.body) {
                encoded |= 1 << 0;
            }
            else if (options.canvas && warnOnceCanvasSet) {
                warnOnceCanvasSet = false;
                console.warn('dataSelection.body is not set but providing canvas for body');
            }
            if (options.dataSelection.text || options.dataSelection.annotation) {
                console.error('dataSelection.text and dataSelection.annotation are deprecated');
            }
            if (options.dataSelection.semantics) {
                encoded |= 1 << 3;
            }
            rustOptions.data_selection = encoded;
        }
        return rustOptions;
    }
    retrievePagesInfoFromSession(session) {
        return session.retrievePagesInfo();
    }
    /**
     * Render a Typst document to canvas.
     */
    renderCanvas(options) {
        return this.withinOptionSession(options, async (sessionRef) => {
            return this.renderer.render_page_to_canvas(sessionRef[kObject], options.canvas || undefined, this.canvasOptionsToRust(options));
        });
    }
    hitCanvasPageBound(options) {
        const result = this.renderer.hit_canvas_page_bound(options.renderSession[kObject], options.pageOffset, options.x, options.y);
        return result === null || result === undefined ? undefined : result;
    }
    // async renderPdf(artifactContent: string): Promise<Uint8Array> {
    // return this.renderer.render_to_pdf(artifactContent);
    // }
    async inAnimationFrame(fn) {
        return new Promise((resolve, reject) => {
            requestAnimationFrame(() => {
                try {
                    resolve(fn());
                }
                catch (e) {
                    reject(e);
                }
            });
        });
    }
    async renderDisplayLayer(session, canvasList, options) {
        const pages_info = session[kObject].pages_info;
        const page_count = pages_info.page_count;
        const doRender = async (i, page_off) => {
            const canvas = canvasList[i];
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                throw new Error('canvas context is null');
            }
            return await this.renderCanvas({
                ...options,
                canvas: ctx,
                renderSession: session,
                pageOffset: page_off,
            });
        };
        const t = performance.now();
        const textContentList = await (async () => {
            const results = [];
            for (let i = 0; i < page_count; i++) {
                results.push(await this.inAnimationFrame(() => doRender(i, i)));
            }
            return results;
        })();
        const t2 = performance.now();
        console.log(`display layer used: render = ${(t2 - t).toFixed(1)}ms`);
        return textContentList;
    }
    renderTextLayer(layerList, textSourceList) {
        const t2 = performance.now();
        layerList.forEach((layer, i) => {
            layer.innerHTML = textSourceList[i].htmlSemantics[0];
        });
        const t3 = performance.now();
        console.log(`text layer used: render = ${(t3 - t2).toFixed(1)}ms`);
    }
    async render(options) {
        if ('format' in options) {
            if (options.format !== 'vector') {
                const artifactFormats = ['serde_json', 'js', 'ir'];
                if (artifactFormats.includes(options.format)) {
                    // deprecated
                    throw new Error(`deprecated format ${options.format}, please use vector format`);
                }
            }
        }
        return this.renderToCanvas(options);
    }
    async renderDom(options) {
        if ('format' in options) {
            if (options.format !== 'vector') {
                const artifactFormats = ['serde_json', 'js', 'ir'];
                if (artifactFormats.includes(options.format)) {
                    // deprecated
                    throw new Error(`deprecated format ${options.format}, please use vector format`);
                }
            }
        }
        return this.withinOptionSession(options, async (sessionRef) => {
            const t = new TypstDomDocument({
                ...options,
                renderMode: 'dom',
                hookedElem: options.container,
                kModule: sessionRef,
                renderer: this,
            });
            t;
            await t.impl.mountDom(options.pixelPerPt);
            return t;
        });
    }
    async renderToCanvas(options) {
        let session;
        let renderPageResults;
        const mountContainer = options.container;
        mountContainer.style.visibility = 'hidden';
        const doRenderDisplayLayer = async (canvasList, resetLayout) => {
            try {
                renderPageResults = await this.renderDisplayLayer(session, canvasList, options);
                resetLayout();
            }
            finally {
                mountContainer.style.visibility = 'visible';
            }
        };
        return this.withinOptionSession(options, async (sessionRef) => {
            session = sessionRef;
            if (session[kObject].pages_info.page_count === 0) {
                throw new Error(`No page found in session`);
            }
            if (options.pixelPerPt !== undefined && options.pixelPerPt <= 0) {
                throw new Error('Invalid typst.RenderOptions.pixelPerPt, should be a positive number ' +
                    options.pixelPerPt);
            }
            let backgroundColor = options.backgroundColor;
            if (backgroundColor !== undefined) {
                if (!/^#[0-9a-f]{6}$/.test(backgroundColor)) {
                    throw new Error('Invalid typst.backgroundColor color for matching ^#?[0-9a-f]{6}$ ' + backgroundColor);
                }
            }
            session.pixelPerPt = options.pixelPerPt ?? TypstDefaultParams.PIXEL_PER_PT;
            session.backgroundColor = backgroundColor ?? '#ffffff';
            const t = performance.now();
            const pageView = new RenderView(this.retrievePagesInfoFromSession(session), mountContainer, options);
            const t2 = performance.now();
            console.log(`layer used: retrieve = ${(t2 - t).toFixed(1)}ms`);
            await doRenderDisplayLayer(pageView.canvasList, () => pageView.resetLayout());
            this.renderTextLayer(pageView.textLayerList, renderPageResults);
            return;
        });
    }
    createModule(b) {
        return Promise.resolve(new RenderSession(this, this.renderer.create_session(b &&
            this.createOptionsToRust({
                format: 'vector',
                artifactContent: b,
            }))));
    }
    async createWorkerV0(worker) {
        return new TypstWorker(this, await this.renderer.create_worker(worker));
    }
    workerBridge() {
        return this.renderer.create_worker_bridge();
    }
    renderSvg(options, container) {
        if (options instanceof RenderSession || container) {
            throw new Error('removed api, please use renderToSvg({ renderSession, container }) instead');
        }
        return this.withinOptionSession(options, async (sessionRef) => {
            let parts = undefined;
            if (options.data_selection) {
                parts = 0;
                if (options.data_selection.body) {
                    parts |= 1 << 0;
                }
                if (options.data_selection.defs) {
                    parts |= 1 << 1;
                }
                if (options.data_selection.css) {
                    parts |= 1 << 2;
                }
                if (options.data_selection.js) {
                    parts |= 1 << 3;
                }
            }
            return Promise.resolve(this.renderer.svg_data(sessionRef[kObject], parts));
        });
    }
    renderSvgDiff(options) {
        if (!options.window) {
            return this.renderer.render_svg_diff(options.renderSession[kObject], 0, 0, 1e33, 1e33);
        }
        return this.renderer.render_svg_diff(options.renderSession[kObject], options.window.lo.x, options.window.lo.y, options.window.hi.x, options.window.hi.y);
    }
    renderToSvg(options) {
        return this.withinOptionSession(options, async (sessionRef) => {
            return Promise.resolve(this.renderer.render_svg(sessionRef[kObject], options.container));
        });
    }
    getCustomV1(options) {
        return Promise.resolve(this.renderer.get_customs(options.renderSession[kObject]));
    }
    resetSession(session) {
        return this.renderer.reset(session[kObject]);
    }
    manipulateData(opts) {
        return this.renderer.manipulate_data(opts.renderSession[kObject], opts.action ?? 'reset', opts.data);
    }
    withinOptionSession(options, fn) {
        function isRenderByContentOption(options) {
            return 'artifactContent' in options;
        }
        if ('renderSession' in options) {
            return fn(options.renderSession);
        }
        if (isRenderByContentOption(options)) {
            // todo: remove any
            return this.runWithSession(options, fn);
        }
        throw new Error('Invalid render options, should be one of RenderByContentOptions|RenderBySessionOptions');
    }
    async runWithSession(arg1, arg2) {
        let options = arg1;
        let fn = arg2;
        if (!arg2) {
            options = undefined;
            fn = arg1;
        }
        const session = this.renderer.create_session(
        /* moved */ options && this.createOptionsToRust(options));
        try {
            const res = await fn(new RenderSession(this, session));
            session.free();
            return res;
        }
        catch (e) {
            session.free();
            throw e;
        }
    }
}
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicmVuZGVyZXIubWpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vc3JjL3JlbmRlcmVyLm10cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFJQSxPQUFPLEVBSUwsa0JBQWtCLEVBQ2xCLE9BQU8sR0FDUixNQUFNLHNCQUFzQixDQUFDO0FBYzlCLE9BQU8sRUFBRSxVQUFVLEVBQUUsTUFBTSwwQkFBMEIsQ0FBQztBQUN0RCxPQUFPLEVBQUUsY0FBYyxFQUFFLE1BQU0sWUFBWSxDQUFDO0FBQzVDLE9BQU8sRUFBRSxjQUFjLEVBQUUsTUFBTSxZQUFZLENBQUM7QUFDNUMsT0FBTyxFQUFFLGdCQUFnQixFQUFFLE1BQU0sV0FBVyxDQUFDO0FBZTdDOzs7Ozs7R0FNRztBQUNILE1BQU0sT0FBTyxhQUFhO0lBYWQ7SUFaVjs7T0FFRztJQUNJLENBQUMsT0FBTyxDQUFDLENBQXNCO0lBRXRDOztPQUVHO0lBQ0g7SUFDRTs7T0FFRztJQUNLLE1BQXFCLEVBQzdCLENBQXNCO1FBRGQsV0FBTSxHQUFOLE1BQU0sQ0FBZTtRQUc3QixJQUFJLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQyxDQUFDO0lBQ3BCLENBQUM7SUFFRDs7Ozs7Ozs7O09BU0c7SUFDSCxJQUFJLGVBQWUsQ0FBQyxDQUFxQjtRQUN2QyxJQUFJLENBQUMsS0FBSyxTQUFTLEVBQUUsQ0FBQztZQUNwQixJQUFJLENBQUMsT0FBTyxDQUFDLENBQUMsZ0JBQWdCLEdBQUcsQ0FBQyxDQUFDO1FBQ3JDLENBQUM7SUFDSCxDQUFDO0lBRUQ7Ozs7OztPQU1HO0lBQ0gsSUFBSSxlQUFlO1FBQ2pCLE9BQU8sSUFBSSxDQUFDLE9BQU8sQ0FBQyxDQUFDLGdCQUFnQixDQUFDO0lBQ3hDLENBQUM7SUFFRDs7Ozs7O09BTUc7SUFDSCxJQUFJLFVBQVUsQ0FBQyxDQUFxQjtRQUNsQyxJQUFJLENBQUMsS0FBSyxTQUFTLEVBQUUsQ0FBQztZQUNwQixJQUFJLENBQUMsT0FBTyxDQUFDLENBQUMsWUFBWSxHQUFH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T0FBTyxDQUFDLEVBQUUsQ0FBQztZQUNyQyxtQkFBbUI7WUFDbkIsT0FBTyxJQUFJLENBQUMsY0FBYyxDQUFDLE9BQWMsRUFBRSxFQUFTLENBQUMsQ0FBQztRQUN4RCxDQUFDO1FBRUQsTUFBTSxJQUFJLEtBQUssQ0FDYix3RkFBd0YsQ0FDekYsQ0FBQztJQUNKLENBQUM7SUFPRCxLQUFLLENBQUMsY0FBYyxDQUFJLElBQVMsRUFBRSxJQUFVO1FBQzNDLElBQUksT0FBTyxHQUE4QyxJQUFJLENBQUM7UUFDOUQsSUFBSSxFQUFFLEdBQTJDLElBQUksQ0FBQztRQUV0RCxJQUFJLENBQUMsSUFBSSxFQUFFLENBQUM7WUFDVixPQUFPLEdBQUcsU0FBUyxDQUFDO1lBQ3BCLEVBQUUsR0FBRyxJQUFJLENBQUM7UUFDWixDQUFDO1FBRUQsTUFBTSxPQUFPLEdBQUcsSUFBSSxDQUFDLFFBQVEsQ0FBQyxjQUFjO1FBQzFDLFdBQVcsQ0FBQyxPQUFPLElBQUksSUFBSSxDQUFDLG1CQUFtQixDQUFDLE9BQU8sQ0FBQyxDQUN6RCxDQUFDO1FBQ0YsSUFBSSxDQUFDO1lBQ0gsTUFBTSxHQUFHLEdBQUcsTUFBTSxFQUFFLENBQUMsSUFBSSxhQUFhLENBQUMsSUFBSSxFQUFFLE9BQU8sQ0FBQyxDQUFDLENBQUM7WUFDdkQsT0FBTyxDQUFDLElBQUksRUFBRSxDQUFDO1lBQ2YsT0FBTyxHQUFHLENBQUM7UUFDYixDQUFDO1FBQUMsT0FBTyxDQUFDLEVBQUUsQ0FBQztZQUNYLE9BQU8sQ0FBQyxJQUFJLEVBQUUsQ0FBQztZQUNmLE1BQU0sQ0FBQyxDQUFDO1FBQ1YsQ0FBQztJQUNILENBQUM7Q0FDRiIsInNvdXJjZXNDb250ZW50IjpbIi8vIEB0cy1pZ25vcmVcbmltcG9ydCB0eXBlICogYXMgdHlwc3QgZnJvbSAnQG15cmlhZGRyZWFtaW4vdHlwc3QtdHMtcmVuZGVyZXInO1xuXG5pbXBvcnQgdHlwZSB7IEluaXRPcHRpb25zIH0gZnJvbSAnLi9vcHRpb25zLmluaXQubWpzJztcbmltcG9ydCB7XG4gIENhbnZhc1BhZ2VCb3VuZCxcbiAgUGFnZUluZm8sXG4gIFJlbmRlckNhbnZhc1Jlc3VsdCxcbiAgVHlwc3REZWZhdWx0UGFyYW1zLFxuICBrT2JqZWN0LFxufSBmcm9tICcuL2ludGVybmFsLnR5cGVzLm1qcyc7XG5pbXBvcnQge1xuICBDcmVhdGVTZXNzaW9uT3B0aW9ucyxcbiAgUmVuZGVyVG9DYW52YXNPcHRpb25zLFxuICBSZW5kZXJPcHRpb25zLFxuICBSZW5kZXJDYW52YXNPcHRpb25zLFxuICBSZW5kZXJUb1N2Z09wdGlvbnMsXG4gIE1hbmlwdWxhdGVEYXRhT3B0aW9ucyxcbiAgUmVuZGVyU3ZnT3B0aW9ucyxcbiAgUmVuZGVySW5TZXNzaW9uT3B0aW9ucyxcbiAgTW91bnREb21PcHRpb25zLFxuICBPZmZzY3JlZW5SZW5kZXJDYW52YXNPcHRpb25zLFxuICBIaXRDYW52YXNQYWdlQm91bmRPcHRpb25zLFxufSBmcm9tICcuL29wdGlvbnMucmVuZGVyLm1qcyc7XG5pbXBvcnQgeyBSZW5kZXJWaWV3IH0gZnJvbSAnLi9yZW5kZXIvY2FudmFzL3ZpZXcubWpzJztcbmltcG9ydCB7IExhenlXYXNtTW9kdWxlIH0gZnJvbSAnLi93YXNtLm1qcyc7XG5pbXBvcnQgeyBidWlsZENvbXBvbmVudCB9IGZyb20gJy4vaW5pdC5tanMnO1xuaW1wb3J0IHsgVHlwc3REb21Eb2N1bWVudCB9IGZyb20gJy4vZG9tLm1qcyc7XG5cbi8qKlxuICogVGhlIHJlc3VsdCBvZiByZW5kZXJpbmcgYSBUeXBzdCBkb2N1bWVudC5cbiAqIEB0eXBlZGVmIHtPYmplY3R9IFJlbmRlclJlc3VsdFxuICogQHByb3BlcnR5IHtudW1iZXJ9IHdpZHRoIC0gVGhlIHdpZHRoIG9mIHRoZSByZW5kZXJlZCBUeXBzdCBkb2N1bWVudCAoc2luZ2xlIHBhZ2UpLlxuICogQHByb3BlcnR5IHtudW1iZXJ9IGhlaWdodCAtIFRoZSBoZWlnaHQgb2YgdGhlIHJlbmRlcmVkIFR5cHN0IGRvY3VtZW50IChzaW5nbGUgcGFnZSkuXG4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgUmVuZGVyUmVzdWx0IHtcbiAgd2lkdGg6IG51bWJlcjtcbiAgaGVpZ2h0OiBudW1iZXI7XG59XG5cbnR5cGUgQ29udGV4dGVkUmVuZGVyT3B0aW9uczxUPiA9IFQgfCBSZW5kZXJPcHRpb25zPFQ+O1xuXG4vKipcbiAqIFRoZSBzZXNzaW9uIG9mIGEgVHlwc3QgZG9jdW1lbnQuXG4gKiBAcHJvcGVydHkge3N0cmluZ30gYmFja2dyb3VuZENvbG9yIC0gVGhlIGJhY2tncm91bmQgY29sb3Igb2YgdGhlIFR5cHN0XG4gKiBkb2N1bWVudC5cbiAqIEBwcm9wZXJ0eSB7bnVtYmVyfSBwaXhlbFBlclB0IC0gVGhlIHBpeGVsIHBlciBwb2ludCBzY2FsZSB1cCB0aGUgaW1hZ2UuXG4gKlxuICovXG5leHBvcnQgY2xhc3MgUmVuZGVyU2Vzc2lvbiB7XG4gIC8qKlxuICAgKiBAaW50ZXJuYWxcbiAgICovXG4gIHB1YmxpYyBba09iamVjdF06IHR5cHN0LlJlbmRlclNlc3Npb247XG5cbiAgLyoqXG4gICAqIEBpbnRlcm5hbFxuICAgKi9cbiAgY29uc3RydWN0b3IoXG4gICAgLyoqXG4gICAgICogQGludGVybmFsXG4gICAgICovXG4gICAgcHJpdmF0ZSBwbHVnaW46IFR5cHN0UmVuZGVyZXIsXG4gICAgbzogdHlwc3QuUmVuZGVyU2Vzc2lvbixcbiAgKSB7XG4gICAgdGhpc1trT2JqZWN0XSA9IG87XG4gIH1cblxuICAvKipcbiAgICogQGRlcHJlY2F0ZWQgc2V0IGluIHtAbGluayBSZW5kZXJUb0NhbnZhc09wdGlvbnN9IGluc3RlYWRcbiAgICpcbiAgICogU2V0IHRoZSBiYWNrZ3JvdW5kIGNvbG9yIG9mIHRoZSBUeXBzdCBkb2N1bWVudC5cbiAgICogQHBhcmFtIHtzdHJpbmd9IHQgLSBUaGUgYmFja2dyb3VuZCBjb2xvciBpbiBmb3JtYXQgb2YgYF4jP1swLTlhLWZdezZ9JGBcbiAgICpcbiAgICogTm90ZTogRGVmYXVsdCB0byBgI2ZmZmZmZmAuXG4gICAqXG4gICAqIE5vdGU6IE9ubHkgYXZhaWxhYmxlIGluIGNhbnZhcyByZW5kZXJpbmcgbW9kZS5cbiAgICovXG4gIHNldCBiYWNrZ3JvdW5kQ29sb3IodDogc3RyaW5nIHwgdW5kZWZpbmVkKSB7XG4gICAgaWYgKHQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgdGhpc1trT2JqZWN0XS5iYWNrZ3JvdW5kX2NvbG9yID0gdDtcbiAgICB9XG4gIH1cblxuICAvKipcbiAgICogR2V0IHRoZSBiYWNrZ3JvdW5kIGNvbG9yIG9mIHRoZSBUeXBzdCBkb2N1bWVudC5cbiAgICpcbiAgICogTm90ZTogRGVmYXVsdCB0byBgI2ZmZmZmZmAuXG4gICAqXG4gICAqIE5vdGU6IE9ubHkgYXZhaWxhYmxlIGluIGNhbnZhcyByZW5kZXJpbmcgbW9kZS5cbiAgICovXG4gIGdldCBiYWNrZ3JvdW5kQ29sb3IoKTogc3RyaW5nIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpc1trT2JqZWN0XS5iYWNrZ3JvdW5kX2NvbG9yO1xuICB9XG5cbiAgLyoqXG4gICAqIFNldCB0aGUgcGl4ZWwgcGVyIHBvaW50IHNjYWxlIHVwIHRoZSBjYW52YXMgcGFuZWwuXG4gICAqXG4gICAqIE5vdGU6IERlZmF1bHQgdG8gYDNgLlxuICAgKlxuICAgKiBOb3RlOiBPbmx5IGF2YWlsYWJsZSBpbiBjYW52YXMgcmVuZGVyaW5nIG1vZGUuXG4gICAqL1xuICBzZXQgcGl4ZWxQZXJQdCh0OiBudW1iZXIgfCB1bmRlZmluZWQpIHtcbiAgICBpZiAodCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICB0aGlzW2tPYmplY3RdLnBpeGVsX3Blcl9wdCA9IHQ7XG4gICAgfVxuICB9XG5cbiAgLyoqXG4gICAqIEBkZXByZWNhdGVkIHNldCBpbiB7QGxpbmsgUmVuZGVyVG9DYW52YXNPcHRpb25zfSBpbnN0ZWFkXG4gICAqXG4gICAqIEdldCB0aGUgcGl4ZWwgcGVyIHBvaW50IHNjYWxlIHVwIHRoZSBjYW52YXMgcGFuZWwuXG4gICAqXG4gICAqIE5vdGU6IERlZmF1bHQgdG8gYDNgLlxuICAgKlxuICAgKiBOb3RlOiBPbmx5IGF2YWlsYWJsZSBpbiBjYW52YXMgcmVuZGVyaW5nIG1vZGUuXG4gICAqL1xuICBnZXQgcGl4ZWxQZXJQdCgpOiBudW1iZXIgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiB0aGlzW2tPYmplY3RdLnBpeGVsX3Blcl9wdDtcbiAgfVxuXG4gIC8qKlxuICAgKiBSZXNldCBzdGF0ZVxuICAgKi9cbiAgcmVzZXQoKTogdm9pZCB7XG4gICAgdGhpcy5wbHVnaW4ucmVzZXRTZXNzaW9uKHRoaXMpO1xuICB9XG5cbiAgLyoqXG4gICAqIEBkZXByZWNhdGVkXG4gICAqIHVzZSB7QGxpbmsgZG9jV2lkdGh9IGluc3RlYWRcbiAgICovXG4gIGdldCBkb2Nfd2lkdGgoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpc1trT2JqZWN0XS5kb2Nfd2lkdGg7XG4gIH1cblxuICBnZXQgZG9jV2lkdGgoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpc1trT2JqZWN0XS5kb2Nfd2lkdGg7XG4gIH1cblxuICAvKipcbiAgICogQGRlcHJlY2F0ZWRcbiAgICogdXNlIHtAbGluayBkb2NIZWlnaHR9IGluc3RlYWRcbiAgICovXG4gIGdldCBkb2NfaGVpZ2h0KCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXNba09iamVjdF0uZG9jX2hlaWdodDtcbiAgfVxuXG4gIGdldCBkb2NIZWlnaHQoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpc1trT2JqZWN0XS5kb2NfaGVpZ2h0O1xuICB9XG5cbiAgcmV0cmlldmVQYWdlc0luZm8oKTogUGFnZUluZm9bXSB7XG4gICAgY29uc3QgcGFnZXNfaW5mbyA9IHRoaXNba09iamVjdF0ucGFnZXNfaW5mbztcbiAgICBjb25zdCBwYWdlSW5mb3M6IFBhZ2VJbmZvW10gPSBbXTtcbiAgICBjb25zdCBwYWdlQ291bnQgPSBwYWdlc19pbmZvLnBhZ2VfY291bnQ7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwYWdlQ291bnQ7IGkrKykge1xuICAgICAgY29uc3QgcGFnZUFzdCA9IHBhZ2VzX2luZm8ucGFnZShpKTtcbiAgICAgIHBhZ2VJbmZvcy5wdXNoKHtcbiAgICAgICAgcGFnZU9mZnNldDogcGFnZUFzdC5wYWdlX29mZixcbiAgICAgICAgd2lkdGg6IHBhZ2VBc3Qud2lkdGhfcHQsXG4gICAgICAgIGhlaWdodDogcGFnZUFzdC5oZWlnaHRfcHQsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gcGFnZUluZm9zO1xuICB9XG5cbiAgZ2V0U291cmNlTG9jKHBhdGg6IFVpbnQzMkFycmF5KTogc3RyaW5nIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gKHRoaXNba09iamVjdF0gYXMgdHlwc3QuUmVuZGVyU2Vzc2lvbikuc291cmNlX3NwYW4ocGF0aCk7XG4gIH1cblxuICAvKipcbiAgICogU2VlIHtAbGluayBUeXBzdFJlbmRlcmVyI3JlbmRlclN2Z30gZm9yIG1vcmUgZGV0YWlscy5cbiAgICovXG4gIHJlbmRlclN2ZyhvcHRpb25zOiBDb250ZXh0ZWRSZW5kZXJPcHRpb25zPFJlbmRlclN2Z09wdGlvbnM+KTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4ucmVuZGVyU3ZnKHtcbiAgICAgIHJlbmRlclNlc3Npb246IHRoaXMsXG4gICAgICAuLi5vcHRpb25zLFxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFNlZSB7QGxpbmsgVHlwc3RSZW5kZXJlciNyZW5kZXJUb1N2Z30gZm9yIG1vcmUgZGV0YWlscy5cbiAgICovXG4gIHJlbmRlclRvU3ZnKG9wdGlvbnM6IENvbnRleHRlZFJlbmRlck9wdGlvbnM8UmVuZGVyVG9TdmdPcHRpb25zPik6IFByb21pc2U8Ym9vbGVhbj4ge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi5yZW5kZXJUb1N2Zyh7XG4gICAgICByZW5kZXJTZXNzaW9uOiB0aGlzLFxuICAgICAgLi4ub3B0aW9ucyxcbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBTZWUge0BsaW5rIFR5cHN0UmVuZGVyZXIjcmVuZGVyQ2FudmFzfSBmb3IgbW9yZSBkZXRhaWxzLlxuICAgKi9cbiAgcmVuZGVyQ2FudmFzKG9wdGlvbnM6IENvbnRleHRlZFJlbmRlck9wdGlvbnM8UmVuZGVyQ2FudmFzT3B0aW9ucz4pOiBQcm9taXNlPFJlbmRlckNhbnZhc1Jlc3VsdD4ge1xuICAgIHJldHVybiB0aGlzLnBsdWdpbi5yZW5kZXJDYW52YXMoe1xuICAgICAgcmVuZGVyU2Vzc2lvbjogdGhpcyxcbiAgICAgIC4uLm9wdGlvbnMsXG4gICAgfSk7XG4gIH1cblxuICAvKipcbiAgICogU2VlIHtAbGluayBUeXBzdFJlbmRlcmVyI2hpdENhbnZhc1BhZ2VCb3VuZH0gZm9yIG1vcmUgZGV0YWlscy5cbiAgICovXG4gIGhpdENhbnZhc1BhZ2VCb3VuZChvcHRpb25zOiBIaXRDYW52YXNQYWdlQm91bmRPcHRpb25zKTogQ2FudmFzUGFnZUJvdW5kIHwgdW5kZWZpbmVkIHtcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4uaGl0Q2FudmFzUGFnZUJvdW5kKHtcbiAgICAgIHJlbmRlclNlc3Npb246IHRoaXMsXG4gICAgICAuLi5vcHRpb25zLFxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFNlZSB7QGxpbmsgVHlwc3RSZW5kZXJlciNtYW5pcHVsYXRlRGF0YX0gZm9yIG1vcmUgZGV0YWlscy5cbiAgICovXG4gIG1hbmlwdWxhdGVEYXRhKG9wdHM6IE1hbmlwdWxhdGVEYXRhT3B0aW9ucykge1xuICAgIHRoaXMucGx1Z2luLm1hbmlwdWxhdGVEYXRhKHtcbiAgICAgIHJlbmRlclNlc3Npb246IHRoaXMsXG4gICAgICAuLi5vcHRzLFxuICAgIH0pO1xuICB9XG5cbiAgLyoqXG4gICAqIFNlZSB7QGxpbmsgVHlwc3RSZW5kZXJlciNyZW5kZXJTdmdEaWZmfSBmb3IgbW9yZSBkZXRhaWxzLlxuICAgKi9cbiAgcmVuZGVyU3ZnRGlmZihvcHRzOiBSZW5kZXJTdmdPcHRpb25zKTogc3RyaW5nIHtcbiAgICByZXR1cm4gdGhpcy5wbHVnaW4ucmVuZGVyU3ZnRGlmZih7XG4gICAgICByZW5kZXJTZXNzaW9uOiB0aGlzLFxuICAgICAgLi4ub3B0cyxcbiAgICB9KTtcbiAgfVxuXG4gIC8qKlxuICAgKiBAZGVwcmVjYXRlZFxuICAgKiB1c2Uge0BsaW5rIGdldFNvdXJjZUxvY30gaW5zdGVhZFxuICAgKi9cbiAgZ2V0X3NvdXJjZV9sb2MocGF0aDogVWludDMyQXJyYXkpOiBzdHJpbmcgfCB1bmRlZmluZWQge1xuICAgIHJldHVybiAodGhpc1trT2JqZWN0XSBhcyB0eXBzdC5SZW5kZXJTZXNzaW9uKS5zb3VyY2Vfc3BhbihwYXRoKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBAZGVwcmVjYXRlZFxuICAgKiB1c2Uge0BsaW5rIHJlbmRlclN2Z0RpZmZ9IGluc3RlYWRcbiAgICovXG4gIHJlbmRlcl9pbl93aW5kb3cocmVjdF9sb194OiBudW1iZXIsIHJlY3RfbG9feTogbnVtYmVyLCByZWN0X2hpX3g6IG51bWJlciwgcmVjdF9oaV95OiBudW1iZXIpIHtcbiAgICByZXR1cm4gdGhpc1trT2JqZWN0XS5yZW5kZXJfaW5fd2luZG93KHJlY3RfbG9feCwgcmVjdF9sb195LCByZWN0X2hpX3gsIHJlY3RfaGlfeSk7XG4gIH1cblxuICAvKipcbiAgICogQGRlcHJlY2F0ZWRcbiAgICogdXNlIHtAbGluayBtYW5pcHVsYXRlRGF0YX0gaW5zdGVhZFxuICAgKi9cbiAgbWVyZ2VfZGVsdGEoZGF0YTogVWludDhBcnJheSkge1xuICAgIHRoaXMucGx1Z2luLm1hbmlwdWxhdGVEYXRhKHtcbiAgICAgIHJlbmRlclNlc3Npb246IHRoaXMsXG4gICAgICBhY3Rpb246ICdtZXJnZScsXG4gICAgICBkYXRhLFxuICAgIH0pO1xuICB9XG59XG5cbi8qKlxuICogQGludGVybmFsXG4gKi9cbmNvbnN0IGVudW0gTWFuYWdlU3RhdHVzIHtcbiAgRGVsZXRlLFxuICBOZXcsXG4gIFVwZGF0ZSxcbn1cblxuZXhwb3J0IGNsYXNzIFR5cHN0V29ya2VyIHtcbiAgLyoqXG4gICAqIEBpbnRlcm5hbFxuICAgKi9cbiAgcHVibGljIFtrT2JqZWN0XTogdHlwc3QuVHlwc3RXb3JrZXI7XG5cbiAgLyoqXG4gICAqIEBpbnRlcm5hbFxuICAgKi9cbiAgY29uc3RydWN0b3IoXG4gICAgLyoqXG4gICAgICogQGludGVybmFsXG4gICAgICovXG4gICAgcHJpdmF0ZSBwbHVnaW46IFR5cHN0UmVuZGVyZXJEcml2ZXIsXG4gICAgbzogdHlwc3QuVHlwc3RXb3JrZXIsXG4gICkge1xuICAgIHRoaXNba09iamVjdF0gPSBvO1xuICB9XG5cbiAgLyoqXG4gICAqIFNlZSB7QGxpbmsgVHlwc3RSZW5kZXJlciNtYW5pcHVsYXRlRGF0YX0gZm9yIG1vcmUgZGV0YWlscy5cbiAgICovXG4gIG1hbmlwdWxhdGVEYXRhKGFjdGlvbjogc3RyaW5nLCBkYXRhOiBVaW50OEFycmF5KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgcmV0dXJuIHRoaXNba09iamVjdF0ubWFuaXB1bGF0ZV9kYXRhKGFjdGlvbiwgZGF0YSk7XG4gIH1cblxuICAvKipcbiAgICogQGludGVybmFsXG4gICAqL1xuICBtYW5hZ2VkQ2FudmFzRWxlbUxpc3QgPSBuZXcgTWFwPHN0cmluZywgW01hbmFnZVN0YXR1cywgT2Zmc2NyZWVuUmVuZGVyQ2FudmFzT3B0aW9uc10+KCk7XG4gIC8qKlxuICAgKiBAaW50ZXJuYWxcbiAgICovXG4gIGNhbnZhc0NvdW50ZXIgPSBNYXRoLnJhbmRvbSgpO1xuICAvKipcbiAgICogWW91IG11c3Qgc3VibWl0IGFsbCBjYW52YXMgaW4gcGFnZXMgdG8gZW5zdXJlIHN5bmNocm9uaXphdGlvbiB3aXRoIHRoZSBiYWNrZ3JvdW5kIHdvcmtlclxuICAgKlxuICAgKiBTZWUge0BsaW5rIFR5cHN0UmVuZGVyZXIjcmVuZGVyQ2FudmFzfSBmb3IgbW9yZSBkZXRhaWxzLlxuICAgKi9cbiAgcmVuZGVyQ2FudmFzKGNhbnZhc0VsZW1MaXN0OiBPZmZzY3JlZW5SZW5kZXJDYW52YXNPcHRpb25zW10pOiBQcm9taXNlPFJlbmRlckNhbnZhc1Jlc3VsdFtdPiB7XG4gICAgY29uc3QgbSA9IHRoaXMubWFuYWdlZENhbnZhc0VsZW1MaXN0O1xuICAgIGZvciAoY29uc3QgW18sIGVsZW1dIG9mIG0pIHtcbiAgICAgIGVsZW1bMF0gPSBNYW5hZ2VTdGF0dXMuRGVsZXRlO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgZWxlbSBvZiBjYW52YXNFbGVtTGlzdCkge1xuICAgICAgY29uc3QgY2FudmFzID0gZWxlbS5jYW52YXM7XG4gICAgICBsZXQgZWxlbUlkID0gY2FudmFzLmRhdGFzZXQubWFuYWdlSWQ7XG4gICAgICBsZXQgYWN0aW9uID0gTWFuYWdlU3RhdHVzLlVwZGF0ZTtcbiAgICAgIGlmICghZWxlbUlkKSB7XG4gICAgICAgIGVsZW1JZCA9IHRoaXMuY2FudmFzQ291bnRlci50b0ZpeGVkKDUpO1xuICAgICAgICB0aGlzLmNhbnZhc0NvdW50ZXIgKz0gMTtcbiAgICAgICAgY2FudmFzLmRhdGFzZXQubWFuYWdlSWQgPSBlbGVtSWQ7XG4gICAgICAgIGFjdGlvbiA9IE1hbmFnZVN0YXR1cy5OZXc7XG4gICAgICB9XG5cbiAgICAgIGxldCBwcmV2ID0gbS5nZXQoZWxlbUlkKTtcbiAgICAgIGlmIChwcmV2ICYmIHByZXZbMF0gIT09IE1hbmFnZVN0YXR1cy5EZWxldGUpIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKCdjYW5ub3QgdXBkYXRlIGEgY2FudmFzIGZvciB0d28gdGltZXMgaW4gYmF0Y2gnKTtcbiAgICAgIH1cblxuICAgICAgbS5zZXQoZWxlbUlkLCBbYWN0aW9uLCB7IC4uLmVsZW0gfV0pO1xuICAgIH1cblxuICAgIGNvbnN0IGVudHJpZXMgPSBBcnJheS5mcm9tKG0uZW50cmllcygpKTtcbiAgICBjb25zdCBhY3Rpb25zID0gbmV3IFVpbnQ4QXJyYXkoZW50cmllcy5sZW5ndGgpO1xuICAgIGNvbnN0IGVsZW1lbnRzID0gbmV3IEFycmF5KGVudHJpZXMubGVuZ3RoKTtcbiAgICBjb25zdCBvcHRpb25zID0gZW50cmllcy5tYXAoKFtrZXksIFthY3Rpb24sIGVsZW1dXSwgaW5kZXgpID0+IHtcbiAgICAgIGlmICghYWN0aW9uKSB7XG4gICAgICAgIG0uZGVsZXRlKGtleSk7XG4gICAgICB9XG5cbiAgICAgIGFjdGlvbnNbaW5kZXhdID0gYWN0aW9uO1xuICAgICAgZWxlbWVudHNbaW5kZXhdID0gZWxlbS5jYW52YXM7XG4gICAgICByZXR1cm4gdGhpcy5wbHVnaW4uY2FudmFzT3B0aW9uc1RvUnVzdChlbGVtKTtcbiAgICB9KTtcblxuICAgIHJldHVybiB0aGlzW2tPYmplY3RdLnJlbmRlcl9jYW52YXMoYWN0aW9ucywgZWxlbWVudHMsIG9wdGlvbnMpO1xuICB9XG5cbiAgYXN5bmMgcmV0cmlldmVQYWdlc0luZm8oKTogUHJvbWlzZTxQYWdlSW5mb1tdPiB7XG4gICAgY29uc3QgcGFnZXNfaW5mbyA9IGF3YWl0IHRoaXNba09iamVjdF0uZ2V0X3BhZ2VzX2luZm8oKTtcbiAgICBjb25zb2xlLmxvZyhwYWdlc19pbmZvKTtcbiAgICBjb25zdCBwYWdlSW5mb3M6IFBhZ2VJbmZvW10gPSBbXTtcbiAgICBjb25zdCBwYWdlQ291bnQgPSBwYWdlc19pbmZvLnBhZ2VfY291bnQ7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwYWdlQ291bnQ7IGkrKykge1xuICAgICAgY29uc3QgcGFnZUFzdCA9IHBhZ2VzX2luZm8ucGFnZShpKTtcbiAgICAgIHBhZ2VJbmZvcy5wdXNoKHtcbiAgICAgICAgcGFnZU9mZnNldDogcGFnZUFzdC5wYWdlX29mZixcbiAgICAgICAgd2lkdGg6IHBhZ2VBc3Qud2lkdGhfcHQsXG4gICAgICAgIGhlaWdodDogcGFnZUFzdC5oZWlnaHRfcHQsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICByZXR1cm4gcGFnZUluZm9zO1xuICB9XG59XG5cbi8qKlxuICogQGRlcHJlY2F0ZWRcbiAqIHVzZSB7QGxpbmsgVHlwc3RSZW5kZXJlcn0gaW5zdGVhZFxuICovXG5leHBvcnQgaW50ZXJmYWNlIFR5cHN0U3ZnUmVuZGVyZXIge1xuICAvKipcbiAgICogUmVuZGVyIGEgVHlwc3QgZG9jdW1lbnQgdG8gc3ZnLlxuICAgKiBAcGFyYW0ge1JlbmRlck9wdGlvbnM8UmVuZGVyVG9TdmdPcHRpb25zPn0gb3B0aW9ucyAtIFRoZSBvcHRpb25zIGZvclxuICAgKiByZW5kZXJpbmcgYSBUeXBzdCBkb2N1bWVudCB0byBzcGVjaWZpZWQgY29udGFpbmVyLlxuICAgKiBAcmV0dXJucyB7dm9pZH0gLSBUaGUgcmVzdWx0IG9mIHJlbmRlcmluZyBhIFR5cHN0IGRvY3VtZW50LlxuICAgKiBAZXhhbXBsZVxuICAgKiBgYGB0eXBlc2NyaXB0XG4gICAqIGxldCBmZXRjaERvYyA9IChwYXRoKSA9PiBmZXRjaChwYXRoKS50aGVuKFxuICAgKiAgIHJlc3BvbnNlID0+IG5ldyBVaW50OEFycmF5KHJlc3BvbnNlLmFycmF5QnVmZmVyKCkpKVxuICAgKiByZW5kZXJlci5yZW5kZXJUb1N2Zyh7XG4gICAqICAgY29udGFpbmVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udGFpbmVyJyksXG4gICAqICAgYXJ0aWZhY3RDb250ZW50OiBhd2FpdCBmZXRjaERvYygndHlwc3QtbWFpbi5zaXIuaW4nKSxcbiAgICogfSk7XG4gICAqIGBgYFxuICAgKi9cbiAgcmVuZGVyVG9Tdmcob3B0aW9uczogUmVuZGVyT3B0aW9uczxSZW5kZXJUb1N2Z09wdGlvbnM+KTogUHJvbWlzZTxib29sZWFuPjtcbn1cblxuLyoqXG4gKiBUaGUgaW50ZXJmYWNlIG9mIFR5cHN0IHJlbmRlcmVyLlxuICovXG5leHBvcnQgaW50ZXJmYWNlIFR5cHN0UmVuZGVyZXIgZXh0ZW5kcyBUeXBzdFN2Z1JlbmRlcmVyIHtcbiAgLyoqXG4gICAqIEluaXRpYWxpemUgdGhlIHR5cHN0IHJlbmRlcmVyLlxuICAgKiBAcGFyYW0ge1BhcnRpYWw8SW5pdE9wdGlvbnM+fSBvcHRpb25zIC0gVGhlIG9wdGlvbnMgZm9yIGluaXRpYWxpemluZyB0aGVcbiAgICogdHlwc3QgcmVuZGVyZXIuXG4gICAqL1xuICBpbml0KG9wdGlvbnM/OiBQYXJ0aWFsPEluaXRPcHRpb25zPik6IFByb21pc2U8dm9pZD47XG5cbiAgLyoqXG4gICAqIExvYWQgYSBnbHlwaCBwYWNrIGZvciBhbGwgb2YgdGhlIFR5cHN0IGRvY3VtZW50cyB0byByZW5kZXIuXG4gICAqIE5vdGU6IHRoaXMgZnVuY3Rpb24gaXMgc3RpbGwgdW5kZXIgZGV2ZWxvcG1lbnQuXG4gICAqIEBwYXJhbSBwYWNrXG4gICAqL1xuICBsb2FkR2x5cGhQYWNrKHBhY2s6IHVua25vd24pOiBQcm9taXNlPHZvaWQ+O1xuXG4gIC8qKlxuICAgKiBSZXNldCBzdGF0ZVxuICAgKi9cbiAgcmVzZXRTZXNzaW9uKHNlc3Npb246IFJlbmRlclNlc3Npb24pOiB2b2lkO1xuXG4gIC8qKlxuICAgKiBSZXRyaWV2ZSBwYWdlIGluZm9ybWF0aW9uIG9mIGN1cnJlbnQgc2VsZWN0ZWQgZG9jdW1lbnRcbiAgICovXG4gIHJldHJpZXZlUGFnZXNJbmZvRnJvbVNlc3Npb24oc2Vzc2lvbjogUmVuZGVyU2Vzc2lvbik6IFBhZ2VJbmZvW107XG5cbiAgLyoqXG4gICAqIFJlbmRlciBhIFR5cHN0IGRvY3VtZW50IHRvIGNhbnZhcy5cbiAgICovXG4gIHJlbmRlckNhbnZhcyhvcHRpb25zOiBSZW5kZXJPcHRpb25zPFJlbmRlckNhbnZhc09wdGlvbnM+KTogUHJvbWlzZTxSZW5kZXJDYW52YXNSZXN1bHQ+O1xuXG4gIC8qKlxuICAgKiBIaXQgdGVzdCBhIG5vbi10ZXh0IHZpc3VhbCBib3VuZCBvbiBhIHJlbmRlcmVkIGNhbnZhcyBwYWdlLlxuICAgKi9cbiAgaGl0Q2FudmFzUGFnZUJvdW5kKFxuICAgIG9wdGlvbnM6IFJlbmRlckluU2Vzc2lvbk9wdGlvbnM8SGl0Q2FudmFzUGFnZUJvdW5kT3B0aW9ucz4sXG4gICk6IENhbnZhc1BhZ2VCb3VuZCB8IHVuZGVmaW5lZDtcblxuICAvKipcbiAgICogUmVuZGVyIGEgVHlwc3QgZG9jdW1lbnQgdG8gY2FudmFzLlxuICAgKiBAcGFyYW0ge1JlbmRlck9wdGlvbnM8UmVuZGVyVG9DYW52YXNPcHRpb25zPn0gb3B0aW9ucyAtIFRoZSBvcHRpb25zIGZvclxuICAgKiByZW5kZXJpbmcgYSBUeXBzdCBkb2N1bWVudCB0byBzcGVjaWZpZWQgY29udGFpbmVyLlxuICAgKiBAcmV0dXJucyB7dm9pZH0gLSBUaGUgcmVzdWx0IG9mIHJlbmRlcmluZyBhIFR5cHN0IGRvY3VtZW50LlxuICAgKiBAZXhhbXBsZVxuICAgKiBgYGB0eXBlc2NyaXB0XG4gICAqIGxldCBmZXRjaERvYyA9IChwYXRoKSA9PiBmZXRjaChwYXRoKS50aGVuKFxuICAgKiAgIHJlc3BvbnNlID0+IG5ldyBVaW50OEFycmF5KHJlc3BvbnNlLmFycmF5QnVmZmVyKCkpKVxuICAgKiByZW5kZXJlci5yZW5kZXJUb0NhbnZhcyh7XG4gICAqICAgY29udGFpbmVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udGFpbmVyJyksXG4gICAqICAgcGl4ZWxQZXJQdDogMyxcbiAgICogICBiYWNrZ3JvdW5kQ29sb3I6ICcjZmZmZmZmJyxcbiAgICogICBhcnRpZmFjdENvbnRlbnQ6IGF3YWl0IGZldGNoRG9jKCd0eXBzdC1tYWluLnNpci5pbicpLFxuICAgKiB9KTtcbiAgICogYGBgXG4gICAqL1xuICByZW5kZXJUb0NhbnZhcyhvcHRpb25zOiBSZW5kZXJPcHRpb25zPFJlbmRlclRvQ2FudmFzT3B0aW9ucz4pOiBQcm9taXNlPHZvaWQ+O1xuXG4gIC8qKlxuICAgKiBSZW5kZXIgYSBUeXBzdCBkb2N1bWVudCB0byAobm9uLWluY3JlbWVudGFsKSBzdmcgc3RyaW5nLlxuICAgKiBAcGFyYW0ge1JlbmRlck9wdGlvbnM8UmVuZGVyU3ZnT3B0aW9ucz59IG9wdGlvbnMgLSBUaGUgb3B0aW9ucyBmb3JcbiAgICogcmVuZGVyaW5nIGEgVHlwc3QgZG9jdW1lbnQgdG8gc3BlY2lmaWVkIGNvbnRhaW5lci5cbiAgICogQHJldHVybnMge3N0cmluZ30gLSBUaGUgcmVuZGVyZWQgY29udGVudC5cbiAgICogQGV4YW1wbGVcbiAgICogYGBgdHlwZXNjcmlwdFxuICAgKiBsZXQgZmV0Y2hEb2MgPSAocGF0aCkgPT4gZmV0Y2gocGF0aCkudGhlbihcbiAgICogICByZXNwb25zZSA9PiBuZXcgVWludDhBcnJheShyZXNwb25zZS5hcnJheUJ1ZmZlcigpKSlcbiAgICogY29uc3Qgc3ZnID0gcmVuZGVyZXIucmVuZGVyU3ZnKHtcbiAgICogICBhcnRpZmFjdENvbnRlbnQ6IGF3YWl0IGZldGNoRG9jKCd0eXBzdC1tYWluLnNpci5pbicpLFxuICAgKiB9KTtcbiAgICogYGBgXG4gICAqL1xuICByZW5kZXJTdmcob3B0aW9uczogUmVuZGVyT3B0aW9uczxSZW5kZXJTdmdPcHRpb25zPik6IFByb21pc2U8c3RyaW5nPjtcblxuICAvKipcbiAgICogUmVuZGVyIGEgVHlwc3QgZG9jdW1lbnQgdG8gc3ZnLlxuICAgKiBAcGFyYW0ge1JlbmRlck9wdGlvbnM8UmVuZGVyVG9TdmdPcHRpb25zPn0gb3B0aW9ucyAtIFRoZSBvcHRpb25zIGZvclxuICAgKiByZW5kZXJpbmcgYSBUeXBzdCBkb2N1bWVudCB0byBzcGVjaWZpZWQgY29udGFpbmVyLlxuICAgKiBAZXhhbXBsZVxuICAgKiBgYGB0eXBlc2NyaXB0XG4gICAqIGxldCBmZXRjaERvYyA9IChwYXRoKSA9PiBmZXRjaChwYXRoKS50aGVuKFxuICAgKiAgIHJlc3BvbnNlID0+IG5ldyBVaW50OEFycmF5KHJlc3BvbnNlLmFycmF5QnVmZmVyKCkpKVxuICAgKiByZW5kZXJlci5yZW5kZXJUb1N2Zyh7XG4gICAqICAgY29udGFpbmVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udGFpbmVyJyksXG4gICAqICAgYXJ0aWZhY3RDb250ZW50OiBhd2FpdCBmZXRjaERvYygndHlwc3QtbWFpbi5zaXIuaW4nKSxcbiAgICogfSk7XG4gICAqIGBgYFxuICAgKi9cbiAgcmVuZGVyVG9Tdmcob3B0aW9uczogUmVuZGVyT3B0aW9uczxSZW5kZXJUb1N2Z09wdGlvbnM+KTogUHJvbWlzZTxib29sZWFuPjtcblxuICAvKipcbiAgICogUmV0dXJuIHNlbGVjdGVkIGN1cnJlbnQgc3ZnXG4gICAqL1xuICBnZXRDdXN0b21WMShvcHRpb25zOiBSZW5kZXJJblNlc3Npb25PcHRpb25zPHt9Pik6IFByb21pc2U8YW55PjtcblxuICAvKipcbiAgICogZXhwZXJpbWVudGFsXG4gICAqL1xuICByZW5kZXJTdmdEaWZmKG9wdGlvbnM6IFJlbmRlckluU2Vzc2lvbk9wdGlvbnM8UmVuZGVyU3ZnT3B0aW9ucz4pOiBzdHJpbmc7XG5cbiAgLyoqXG4gICAqIE1hbmlwdWxhdGUgdGhlIFR5cHN0IGRvY3VtZW50IGluIHRoZSBzZXNzaW9uLlxuICAgKiBTZWUge0BsaW5rIE1hbmlwdWxhdGVEYXRhT3B0aW9uc30gZm9yIG1vcmUgZGV0YWlscy5cbiAgICogQHBhcmFtIHtSZW5kZXJTZXNzaW9ufSBzZXNzaW9uIC0gVGhlIFR5cHN0IGRvY3VtZW50IHNlc3Npb24gdGhhdCBoYXMgYmVlblxuICAgKiBjcmVhdGVkIGJ5IFR5cHN0UmVuZGVyZXIuXG4gICAqIEBwYXJhbSB7TWFuaXB1bGF0ZURhdGFPcHRpb25zfSBvcHRzIC0gVGhlIG9wdGlvbnMgZm9yIG1hbmlwdWxhdGluZyB0aGVcbiAgICogVHlwc3QgZG9jdW1lbnQgaW4gdGhlIHNlc3Npb24uXG4gICAqXG4gICAqIEBleGFtcGxlXG4gICAqIHJlc2V0IHRoZSBkYXRhIHRvIHRoZSBpbml0aWFsIHN0YXRlLlxuICAgKiBgYGB0eXBlc2NyaXB0XG4gICAqIGNvbnN0IHNlc3Npb24gPSBhd2FpdCByZW5kZXJlci5jcmVhdGVTZXNzaW9uKC4uLik7XG4gICAqIGF3YWl0IHJlbmRlcmVyLm1hbmlwdWxhdGVEYXRhKHNlc3Npb24sIHtcbiAgICogICBhY3Rpb246ICdyZXNldCcsXG4gICAqICAgZGF0YTogbmV3IFVpbnQ4QXJyYXkoLi4uKSxcbiAgICogfSk7XG4gICAqIGBgYFxuICAgKiBAZXhhbXBsZVxuICAgKiBtZXJnZSB0aGUgZGF0YSB0byB0aGUgY3VycmVudCBzdGF0ZS5cbiAgICogYGBgdHlwZXNjcmlwdFxuICAgKiBjb25zdCBzZXNzaW9uID0gYXdhaXQgcmVuZGVyZXIuY3JlYXRlU2Vzc2lvbiguLi4pO1xuICAgKiAvLy8gcmVzZXQgdGhlIGRhdGEgdG8gdGhlIGluaXRpYWwgc3RhdGVcbiAgICogYXdhaXQgcmVuZGVyZXIubWFuaXB1bGF0ZURhdGEoc2Vzc2lvbiwgZGF0YSgncmVzZXQnKSk7XG4gICAqIC8vLyBtZXJnZSB0aGUgZGF0YSB0byB0aGUgY3VycmVudCBzdGF0ZVxuICAgKiBhd2FpdCByZW5kZXJlci5tYW5pcHVsYXRlRGF0YShzZXNzaW9uLCBkYXRhKCdtZXJnZScpKTtcbiAgICogLy8vIGluY3JlbWVudGFsbHkgbWVyZ2UgdGhlIGRhdGEgYWdhaW5cbiAgICogYXdhaXQgcmVuZGVyZXIubWFuaXB1bGF0ZURhdGEoc2Vzc2lvbiwgZGF0YSgnbWVyZ2UnKSk7XG4gICAqIGBgYFxuICAgKi9cbiAgbWFuaXB1bGF0ZURhdGEob3B0czogUmVuZGVySW5TZXNzaW9uT3B0aW9uczxNYW5pcHVsYXRlRGF0YU9wdGlvbnM+KTogdm9pZDtcblxuICAvKipcbiAgICogUnVuIGEgZnVuY3Rpb24gd2l0aCBhIHNlc3Npb24sIGFuZCB0aGUgc2Vzc2lvbiBpcyBvbmx5IGF2YWlsYWJsZSBkdXJpbmdcbiAgICogdGhlIGZ1bmN0aW9uIGNhbGwuXG4gICAqXG4gICAqIHRoZSBsaWZldGltZSBvZiBzZXNzaW9uIGlzIHF1aXRlIGJ1Zy1wcm9uZSwgc28gd2UgY3VycmVudCBkb2VzIG5vdCBtYWtlIGl0XG4gICAqIGxvbmdlciBsaXZlIHRoYW4gdGhlIGZ1bmN0aW9uIGNhbGwuXG4gICAqIEBwYXJhbSB7ZnVuY3Rpb259IGZuIC0gVGhlIGZ1bmN0aW9uIHRvIHJ1biB3aXRoIGEgc2Vzc2lvbi5cbiAgICogQHJldHVybnMge1Byb21pc2U8VD59IC0gVGhlIHJlc3VsdCBvZiB0aGUgZnVuY3Rpb24uXG4gICAqIEBleGFtcGxlXG4gICAqIHJ1biBhIGZ1bmN0aW9uIHdpdGggYW4gc2Vzc2lvbiB3aXRoIGVtcHR5IHN0YXRlLlxuICAgKlxuICAgKiBgYGB0eXBlc2NyaXB0XG4gICAqIGNvbnN0IHJlcyA9IGF3YWl0IHJlbmRlcmVyLnJ1bldpdGhTZXNzaW9uKGFzeW5jIHNlc3Npb24gPT4ge1xuICAgKiAgIGF3YWl0IHJlbmRlcmVyLm1hbmlwdWxhdGVEYXRhKHNlc3Npb24sIGRhdGEoJ3Jlc2V0JykpO1xuICAgKiAgIHJldHVybiBhd2FpdCByZW5kZXJlci5yZW5kZXJUb0NhbnZhcyh7XG4gICAqICAgICByZW5kZXJTZXNzaW9uOiBzZXNzaW9uLFxuICAgKiAgICAgY29udGFpbmVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udGFpbmVyJyksXG4gICAqICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjZmZmZmZmJyxcbiAgICogICB9KTtcbiAgICogfSk7XG4gICAqIGBgYFxuICAgKlxuICAgKiBAZXhhbXBsZVxuICAgKiBydW4gYSBmdW5jdGlvbiB3aXRoIGFuIHNlc3Npb24gd2l0aCBpbml0aWFsIHN0YXRlLlxuICAgKlxuICAgKiBgYGB0eXBlc2NyaXB0XG4gICAqIGNvbnN0IHJlcyA9IGF3YWl0IHJlbmRlcmVyLnJ1bldpdGhTZXNzaW9uKHtcbiAgICogICBmb3JtYXQ6ICd2ZWN0b3InLFxuICAgKiAgIGFydGlmYWN0Q29udGVudDogbmV3IFVpbnQ4QXJyYXkoLi4uKSxcbiAgICogfSwgd29ya1dpdGhTZXNzaW9uKHNlc3Npb24pKTtcbiAgICogYGBgXG4gICAqXG4gICAqIEBleGFtcGxlXG4gICAqIGxlYWsgdGhlIGxpZmUgc3BhbiBvZiBzZXNzaW9uIChuZWVkIHR5cGVzY3JpcHQgPj0gdjUuMilcbiAgICpcbiAgICogYGBgdHlwZXNjcmlwdFxuICAgKiBjbGFzcyBTdGFja2VkU2Vzc2lvbiB7XG4gICAqICAgc2Vzc2lvbjogUmVuZGVyU2Vzc2lvbjtcbiAgICogICBwcml2YXRlIHJlc29sdmU6IChzZXNzaW9uOiBSZW5kZXJTZXNzaW9uKSA9PiB2b2lkO1xuICAgKiAgIFtTeW1ib2wuZGlzcG9zZV0oKSB7XG4gICAqICAgICB0aGlzLnJlc29sdmUoKTtcbiAgICogICB9XG4gICAqICAgc3RhdGljIGFzeW5jIGNyZWF0ZSgpIHtcbiAgICogICAgIHJldHVybiBuZXcgUHJvbWlzZTxTdGFja2VkU2Vzc2lvbj4ocmVzb2x2ZSA9PiB7XG4gICAqICAgICAgIGNvbnN0IHNlc3Npb24gPSBhd2FpdCByZW5kZXJlci5ydW5XaXRoU2Vzc2lvbihzZXNzaW9uID0+IHtcbiAgICogICAgICAgY29uc3Qgc3RhY2tlZFNlc3Npb24gPSBuZXcgU3RhY2tlZFNlc3Npb24oKTtcbiAgICogICAgICAgc3RhY2tlZFNlc3Npb24uc2Vzc2lvbiA9IHNlc3Npb247XG4gICAqICAgICAgIHN0YWNrZWRTZXNzaW9uLnJlc29sdmUgPSByZXNvbHZlO1xuICAgKiAgICAgICByZXR1cm4gc3RhY2tlZFNlc3Npb247XG4gICAqICAgICB9KTtcbiAgICogICB9XG4gICAqIH1cbiAgICpcbiAgICoge1xuICAgKiAgIGF3YWl0IHVzaW5nIHNlc3Npb24gPSBTdGFja2VkU2Vzc2lvbi5jcmVhdGUoKTtcbiAgICogICAvLy8gZG8gc29tZXRoaW5nIHdpdGggc2Vzc2lvblxuICAgKiB9XG4gICAqIGBgYFxuICAgKi9cbiAgcnVuV2l0aFNlc3Npb248VD4oZm46IChzZXNzaW9uOiBSZW5kZXJTZXNzaW9uKSA9PiBQcm9taXNlPFQ+KTogUHJvbWlzZTxUPjtcbiAgcnVuV2l0aFNlc3Npb248VD4oXG4gICAgb3B0aW9uczogQ3JlYXRlU2Vzc2lvbk9wdGlvbnMsXG4gICAgZm46IChzZXNzaW9uOiBSZW5kZXJTZXNzaW9uKSA9PiBQcm9taXNlPFQ+LFxuICApOiBQcm9taXNlPFQ+O1xuXG4gIGNyZWF0ZVdvcmtlclYwKHdvcmtlcjogV29ya2VyKTogUHJvbWlzZTxUeXBzdFdvcmtlcj47XG5cbiAgcmVuZGVyRG9tKG9wdGlvbnM6IFJlbmRlckluU2Vzc2lvbk9wdGlvbnM8TW91bnREb21PcHRpb25zPik6IFByb21pc2U8VHlwc3REb21Eb2N1bWVudD47XG5cbiAgLyoqXG4gICAqIGFsaWFzIHRvIHtAbGluayBUeXBzdFJlbmRlcmVyI3JlbmRlclRvQ2FudmFzfSwgd2lsbCByZW1vdmUgaW4gdjAuNS4wXG4gICAqIEBkZXByZWNhdGVkXG4gICAqIHVzZSB7QGxpbmsgcmVuZGVyVG9DYW52YXN9IGluc3RlYWRcbiAgICovXG4gIHJlbmRlcihvcHRpb25zOiBSZW5kZXJPcHRpb25zPFJlbmRlclRvQ2FudmFzT3B0aW9ucz4pOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5jb25zdCBnUmVuZGVyZXJNb2R1bGUgPSAobW9kdWxlOiB0eXBlb2YgdHlwc3QpID0+XG4gIG5ldyBMYXp5V2FzbU1vZHVsZShhc3luYyAoYmluPzogYW55KSA9PiB7XG4gICAgcmV0dXJuIGF3YWl0IG1vZHVsZS5kZWZhdWx0KGJpbik7XG4gIH0pO1xuXG4vKipcbiAqIGNyZWF0ZSBhIFR5cHN0IHJlbmRlcmVyLlxuICogQHJldHVybnMge1R5cHN0UmVuZGVyZXJ9IC0gVGhlIFR5cHN0IHJlbmRlcmVyLlxuICogQGV4YW1wbGVcbiAqIGBgYHR5cGVzY3JpcHRcbiAqIGltcG9ydCB7IGNyZWF0ZVR5cHN0UmVuZGVyZXIgfSBmcm9tICd0eXBzdCc7XG4gKiBjb25zdCByZW5kZXJlciA9IGNyZWF0ZVR5cHN0UmVuZGVyZXIoKTtcbiAqIGF3YWl0IHJlbmRlcmVyLmluaXQoKTtcbiAqIGF3YWl0IHJlbmRlcmVyLnJlbmRlcih7XG4gKiAgIGNvbnRhaW5lcjogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbnRhaW5lcicpLFxuICogICBhcnRpZmFjdENvbnRlbnQ6ICd7IC4uLiB9JyxcbiAqIH0pO1xuICogYGBgXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVUeXBzdFJlbmRlcmVyKCk6IFR5cHN0UmVuZGVyZXIge1xuICByZXR1cm4gbmV3IFR5cHN0UmVuZGVyZXJEcml2ZXIoKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlbmRlcmVyQnVpbGRJbmZvKCk6IFByb21pc2U8YW55PiB7XG4gIGNvbnN0IHJlbmRlck1vZHVsZSA9IGF3YWl0IGltcG9ydCgnQG15cmlhZGRyZWFtaW4vdHlwc3QtdHMtcmVuZGVyZXInKTtcbiAgcmV0dXJuIHJlbmRlck1vZHVsZS5yZW5kZXJlcl9idWlsZF9pbmZvKCk7XG59XG5cbmxldCB3YXJuT25jZUNhbnZhc1NldCA9IHRydWU7XG5cbi8qKiBAaW50ZXJuYWwgKi9cbmV4cG9ydCBjbGFzcyBUeXBzdFJlbmRlcmVyRHJpdmVyIHtcbiAgcmVuZGVyZXI6IHR5cHN0LlR5cHN0UmVuZGVyZXI7XG4gIHJlbmRlcmVySnM6IHR5cGVvZiB0eXBzdDtcblxuICBjb25zdHJ1Y3RvcigpIHt9XG5cbiAgYXN5bmMgaW5pdChvcHRpb25zPzogUGFydGlhbDxJbml0T3B0aW9ucz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnJlbmRlcmVySnMgPSBhd2FpdCAob3B0aW9ucz8uZ2V0V3JhcHBlcj8uKCkgfHwgaW1wb3J0KCdAbXlyaWFkZHJlYW1pbi90eXBzdC10cy1yZW5kZXJlcicpKTtcbiAgICBjb25zdCBUeXBzdFJlbmRlcmVyQnVpbGRlciA9IHRoaXMucmVuZGVyZXJKcy5UeXBzdFJlbmRlcmVyQnVpbGRlcjtcbiAgICB0aGlzLnJlbmRlcmVyID0gYXdhaXQgYnVpbGRDb21wb25lbnQoXG4gICAgICBvcHRpb25zLFxuICAgICAgZ1JlbmRlcmVyTW9kdWxlKHRoaXMucmVuZGVyZXJKcyksXG4gICAgICBUeXBzdFJlbmRlcmVyQnVpbGRlcixcbiAgICAgIHt9LFxuICAgICk7XG4gIH1cblxuICBsb2FkR2x5cGhQYWNrKF9wYWNrOiB1bmtub3duKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgLy8gdGhpcy5yZW5kZXJlci5sb2FkX2dseXBoX3BhY2socGFjayk7XG4gICAgcmV0dXJuIFByb21pc2UucmVzb2x2ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVPcHRpb25zVG9SdXN0KG9wdGlvbnM6IFBhcnRpYWw8Q3JlYXRlU2Vzc2lvbk9wdGlvbnM+KTogdHlwc3QuQ3JlYXRlU2Vzc2lvbk9wdGlvbnMge1xuICAgIGNvbnN0IHJ1c3RPcHRpb25zID0gbmV3IHRoaXMucmVuZGVyZXJKcy5DcmVhdGVTZXNzaW9uT3B0aW9ucygpO1xuXG4gICAgaWYgKG9wdGlvbnMuZm9ybWF0ICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHJ1c3RPcHRpb25zLmZvcm1hdCA9IG9wdGlvbnMuZm9ybWF0O1xuICAgIH1cblxuICAgIGlmIChvcHRpb25zLmFydGlmYWN0Q29udGVudCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBydXN0T3B0aW9ucy5hcnRpZmFjdF9jb250ZW50ID0gb3B0aW9ucy5hcnRpZmFjdENvbnRlbnQ7XG4gICAgfVxuXG4gICAgcmV0dXJuIHJ1c3RPcHRpb25zO1xuICB9XG5cbiAgY2FudmFzT3B0aW9uc1RvUnVzdChvcHRpb25zOiBSZW5kZXJDYW52YXNPcHRpb25zKTogdHlwc3QuUmVuZGVyUGFnZUltYWdlT3B0aW9ucyB7XG4gICAgY29uc3QgcnVzdE9wdGlvbnMgPSBuZXcgdGhpcy5yZW5kZXJlckpzLlJlbmRlclBhZ2VJbWFnZU9wdGlvbnMoKTtcbiAgICBpZiAob3B0aW9ucy5wYWdlT2Zmc2V0ID09PSB1bmRlZmluZWQpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcigncGFnZU9mZnNldCBpcyByZXF1aXJlZCBpbiByZWZsZXhvIHYwLjUuMCcpO1xuICAgIH0gZWxzZSB7XG4gICAgICBydXN0T3B0aW9ucy5wYWdlX29mZiA9IG9wdGlvbnMucGFnZU9mZnNldDtcbiAgICB9XG4gICAgaWYgKG9wdGlvbnMuY2FjaGVLZXkgIT09IHVuZGVmaW5lZCkge1xuICAgICAgcnVzdE9wdGlvbnMuY2FjaGVfa2V5ID0gb3B0aW9ucy5jYWNoZUtleTtcbiAgICB9XG4gICAgaWYgKG9wdGlvbnMud2luZG93ICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHJ1c3RPcHRpb25zLndpbmRvd19sb194ID0gb3B0aW9ucy53aW5kb3cubG8ueDtcbiAgICAgIHJ1c3RPcHRpb25zLndpbmRvd19sb195ID0gb3B0aW9ucy53aW5kb3cubG8ueTtcbiAgICAgIHJ1c3RPcHRpb25zLndpbmRvd19oaV94ID0gb3B0aW9ucy53aW5kb3cuaGkueDtcbiAgICAgIHJ1c3RPcHRpb25zLndpbmRvd19oaV95ID0gb3B0aW9ucy53aW5kb3cuaGkueTtcbiAgICB9XG4gICAgaWYgKG9wdGlvbnMuYmFja2dyb3VuZENvbG9yICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIHJ1c3RPcHRpb25zLmJhY2tncm91bmRfY29sb3IgPSBvcHRpb25zLmJhY2tncm91bmRDb2xvcjtcbiAgICB9XG4gICAgaWYgKG9wdGlvbnMucGl4ZWxQZXJQdCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBydXN0T3B0aW9ucy5waXhlbF9wZXJfcHQgPSBvcHRpb25zLnBpeGVsUGVyUHQ7XG4gICAgfVxuICAgIGlmIChvcHRpb25zLmRhdGFTZWxlY3Rpb24gIT09IHVuZGVmaW5lZCkge1xuICAgICAgbGV0IGVuY29kZWQgPSAwO1xuICAgICAgaWYgKG9wdGlvbnMuZGF0YVNlbGVjdGlvbi5ib2R5KSB7XG4gICAgICAgIGVuY29kZWQgfD0gMSA8PCAwO1xuICAgICAgfSBlbHNlIGlmIChvcHRpb25zLmNhbnZhcyAmJiB3YXJuT25jZUNhbnZhc1NldCkge1xuICAgICAgICB3YXJuT25jZUNhbnZhc1NldCA9IGZhbHNlO1xuICAgICAgICBjb25zb2xlLndhcm4oJ2RhdGFTZWxlY3Rpb24uYm9keSBpcyBub3Qgc2V0IGJ1dCBwcm92aWRpbmcgY2FudmFzIGZvciBib2R5Jyk7XG4gICAgICB9XG4gICAgICBpZiAob3B0aW9ucy5kYXRhU2VsZWN0aW9uLnRleHQgfHwgb3B0aW9ucy5kYXRhU2VsZWN0aW9uLmFubm90YXRpb24pIHtcbiAgICAgICAgY29uc29sZS5lcnJvcignZGF0YVNlbGVjdGlvbi50ZXh0IGFuZCBkYXRhU2VsZWN0aW9uLmFubm90YXRpb24gYXJlIGRlcHJlY2F0ZWQnKTtcbiAgICAgIH1cbiAgICAgIGlmIChvcHRpb25zLmRhdGFTZWxlY3Rpb24uc2VtYW50aWNzKSB7XG4gICAgICAgIGVuY29kZWQgfD0gMSA8PCAzO1xuICAgICAgfVxuICAgICAgcnVzdE9wdGlvbnMuZGF0YV9zZWxlY3Rpb24gPSBlbmNvZGVkO1xuICAgIH1cbiAgICByZXR1cm4gcnVzdE9wdGlvbnM7XG4gIH1cblxuICByZXRyaWV2ZVBhZ2VzSW5mb0Zyb21TZXNzaW9uKHNlc3Npb246IFJlbmRlclNlc3Npb24pOiBQYWdlSW5mb1tdIHtcbiAgICByZXR1cm4gc2Vzc2lvbi5yZXRyaWV2ZVBhZ2VzSW5mbygpO1xuICB9XG5cbiAgLyoqXG4gICAqIFJlbmRlciBhIFR5cHN0IGRvY3VtZW50IHRvIGNhbnZhcy5cbiAgICovXG4gIHJlbmRlckNhbnZhcyhvcHRpb25zOiBSZW5kZXJPcHRpb25zPFJlbmRlckNhbnZhc09wdGlvbnM+KTogUHJvbWlzZTxSZW5kZXJDYW52YXNSZXN1bHQ+IHtcbiAgICByZXR1cm4gdGhpcy53aXRoaW5PcHRpb25TZXNzaW9uKG9wdGlvbnMsIGFzeW5jIHNlc3Npb25SZWYgPT4ge1xuICAgICAgcmV0dXJuIHRoaXMucmVuZGVyZXIucmVuZGVyX3BhZ2VfdG9fY2FudmFzKFxuICAgICAgICBzZXNzaW9uUmVmW2tPYmplY3RdLFxuICAgICAgICBvcHRpb25zLmNhbnZhcyB8fCB1bmRlZmluZWQsXG4gICAgICAgIHRoaXMuY2FudmFzT3B0aW9uc1RvUnVzdChvcHRpb25zKSxcbiAgICAgICk7XG4gICAgfSk7XG4gIH1cblxuICBoaXRDYW52YXNQYWdlQm91bmQoXG4gICAgb3B0aW9uczogUmVuZGVySW5TZXNzaW9uT3B0aW9uczxIaXRDYW52YXNQYWdlQm91bmRPcHRpb25zPixcbiAgKTogQ2FudmFzUGFnZUJvdW5kIHwgdW5kZWZpbmVkIHtcbiAgICBjb25zdCByZXN1bHQgPSAodGhpcy5yZW5kZXJlciBhcyBhbnkpLmhpdF9jYW52YXNfcGFnZV9ib3VuZChcbiAgICAgIG9wdGlvbnMucmVuZGVyU2Vzc2lvbltrT2JqZWN0XSxcbiAgICAgIG9wdGlvbnMucGFnZU9mZnNldCxcbiAgICAgIG9wdGlvbnMueCxcbiAgICAgIG9wdGlvbnMueSxcbiAgICApO1xuICAgIHJldHVybiByZXN1bHQgPT09IG51bGwgfHwgcmVzdWx0ID09PSB1bmRlZmluZWQgPyB1bmRlZmluZWQgOiAocmVzdWx0IGFzIENhbnZhc1BhZ2VCb3VuZCk7XG4gIH1cblxuICAvLyBhc3luYyByZW5kZXJQZGYoYXJ0aWZhY3RDb250ZW50OiBzdHJpbmcpOiBQcm9taXNlPFVpbnQ4QXJyYXk+IHtcbiAgLy8gcmV0dXJuIHRoaXMucmVuZGVyZXIucmVuZGVyX3RvX3BkZihhcnRpZmFjdENvbnRlbnQpO1xuICAvLyB9XG5cbiAgcHJpdmF0ZSBhc3luYyBpbkFuaW1hdGlvbkZyYW1lPFQ+KGZuOiAoKSA9PiBQcm9taXNlPFQ+KTogUHJvbWlzZTxUPiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgcmVzb2x2ZShmbigpKTtcbiAgICAgICAgfSBjYXRjaCAoZSkge1xuICAgICAgICAgIHJlamVjdChlKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJlbmRlckRpc3BsYXlMYXllcihcbiAgICBzZXNzaW9uOiBSZW5kZXJTZXNzaW9uLFxuICAgIGNhbnZhc0xpc3Q6IEhUTUxDYW52YXNFbGVtZW50W10sXG4gICAgb3B0aW9uczogUmVuZGVyVG9DYW52YXNPcHRpb25zLFxuICApOiBQcm9taXNlPFJlbmRlckNhbnZhc1Jlc3VsdFtdPiB7XG4gICAgY29uc3QgcGFnZXNfaW5mbyA9IHNlc3Npb25ba09iamVjdF0ucGFnZXNfaW5mbztcbiAgICBjb25zdCBwYWdlX2NvdW50ID0gcGFnZXNfaW5mby5wYWdlX2NvdW50O1xuXG4gICAgY29uc3QgZG9SZW5kZXIgPSBhc3luYyAoaTogbnVtYmVyLCBwYWdlX29mZjogbnVtYmVyKSA9PiB7XG4gICAgICBjb25zdCBjYW52YXMgPSBjYW52YXNMaXN0W2ldO1xuICAgICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgICBpZiAoIWN0eCkge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoJ2NhbnZhcyBjb250ZXh0IGlzIG51bGwnKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBhd2FpdCB0aGlzLnJlbmRlckNhbnZhcyh7XG4gICAgICAgIC4uLm9wdGlvbnMsXG4gICAgICAgIGNhbnZhczogY3R4LFxuICAgICAgICByZW5kZXJTZXNzaW9uOiBzZXNzaW9uLFxuICAgICAgICBwYWdlT2Zmc2V0OiBwYWdlX29mZixcbiAgICAgIH0pO1xuICAgIH07XG5cbiAgICBjb25zdCB0ID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgY29uc3QgdGV4dENvbnRlbnRMaXN0ID0gYXdhaXQgKGFzeW5jICgpID0+IHtcbiAgICAgIGNvbnN0IHJlc3VsdHM6IFJlbmRlckNhbnZhc1Jlc3VsdFtdID0gW107XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHBhZ2VfY291bnQ7IGkrKykge1xuICAgICAgICByZXN1bHRzLnB1c2goYXdhaXQgdGhpcy5pbkFuaW1hdGlvbkZyYW1lKCgpID0+IGRvUmVuZGVyKGksIGkpKSk7XG4gICAgICB9XG5cbiAgICAgIHJldHVybiByZXN1bHRzO1xuICAgIH0pKCk7XG4gICAgY29uc3QgdDIgPSBwZXJmb3JtYW5jZS5ub3coKTtcblxuICAgIGNvbnNvbGUubG9nKGBkaXNwbGF5IGxheWVyIHVzZWQ6IHJlbmRlciA9ICR7KHQyIC0gdCkudG9GaXhlZCgxKX1tc2ApO1xuXG4gICAgcmV0dXJuIHRleHRDb250ZW50TGlzdDtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGV4dExheWVyKGxheWVyTGlzdDogSFRNTERpdkVsZW1lbnRbXSwgdGV4dFNvdXJjZUxpc3Q6IFJlbmRlckNhbnZhc1Jlc3VsdFtdKSB7XG4gICAgY29uc3QgdDIgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBsYXllckxpc3QuZm9yRWFjaCgobGF5ZXIsIGkpID0+IHtcbiAgICAgIGxheWVyLmlubmVySFRNTCA9IHRleHRTb3VyY2VMaXN0W2ldLmh0bWxTZW1hbnRpY3NbMF07XG4gICAgfSk7XG4gICAgY29uc3QgdDMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBjb25zb2xlLmxvZyhgdGV4dCBsYXllciB1c2VkOiByZW5kZXIgPSAkeyh0MyAtIHQyKS50b0ZpeGVkKDEpfW1zYCk7XG4gIH1cblxuICBhc3luYyByZW5kZXIob3B0aW9uczogUmVuZGVyT3B0aW9uczxSZW5kZXJUb0NhbnZhc09wdGlvbnM+KTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKCdmb3JtYXQnIGluIG9wdGlvbnMpIHtcbiAgICAgIGlmIChvcHRpb25zLmZvcm1hdCAhPT0gJ3ZlY3RvcicpIHtcbiAgICAgICAgY29uc3QgYXJ0aWZhY3RGb3JtYXRzID0gWydzZXJkZV9qc29uJywgJ2pzJywgJ2lyJ10gYXMgY29uc3Q7XG4gICAgICAgIGlmIChhcnRpZmFjdEZvcm1hdHMuaW5jbHVkZXMob3B0aW9ucy5mb3JtYXQgYXMgYW55KSkge1xuICAgICAgICAgIC8vIGRlcHJlY2F0ZWRcbiAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoYGRlcHJlY2F0ZWQgZm9ybWF0ICR7b3B0aW9ucy5mb3JtYXR9LCBwbGVhc2UgdXNlIHZlY3RvciBmb3JtYXRgKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiB0aGlzLnJlbmRlclRvQ2FudmFzKG9wdGlvbnMpO1xuICB9XG5cbiAgYXN5bmMgcmVuZGVyRG9tKG9wdGlvbnM6IFJlbmRlckluU2Vzc2lvbk9wdGlvbnM8TW91bnREb21PcHRpb25zPik6IFByb21pc2U8VHlwc3REb21Eb2N1bWVudD4ge1xuICAgIGlmICgnZm9ybWF0JyBpbiBvcHRpb25zKSB7XG4gICAgICBpZiAob3B0aW9ucy5mb3JtYXQgIT09ICd2ZWN0b3InKSB7XG4gICAgICAgIGNvbnN0IGFydGlmYWN0Rm9ybWF0cyA9IFsnc2VyZGVfanNvbicsICdqcycsICdpciddIGFzIGNvbnN0O1xuICAgICAgICBpZiAoYXJ0aWZhY3RGb3JtYXRzLmluY2x1ZGVzKG9wdGlvbnMuZm9ybWF0IGFzIGFueSkpIHtcbiAgICAgICAgICAvLyBkZXByZWNhdGVkXG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKGBkZXByZWNhdGVkIGZvcm1hdCAke29wdGlvbnMuZm9ybWF0fSwgcGxlYXNlIHVzZSB2ZWN0b3IgZm9ybWF0YCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gdGhpcy53aXRoaW5PcHRpb25TZXNzaW9uKG9wdGlvbnMsIGFzeW5jIHNlc3Npb25SZWYgPT4ge1xuICAgICAgY29uc3QgdCA9IG5ldyBUeXBzdERvbURvY3VtZW50KHtcbiAgICAgICAgLi4ub3B0aW9ucyxcbiAgICAgICAgcmVuZGVyTW9kZTogJ2RvbScsXG4gICAgICAgIGhvb2tlZEVsZW06IG9wdGlvbnMuY29udGFpbmVyLFxuICAgICAgICBrTW9kdWxlOiBzZXNzaW9uUmVmLFxuICAgICAgICByZW5kZXJlcjogdGhpcyxcbiAgICAgIH0pO1xuICAgICAgdDtcbiAgICAgIGF3YWl0IHQuaW1wbC5tb3VudERvbShvcHRpb25zLnBpeGVsUGVyUHQpO1xuICAgICAgcmV0dXJuIHQ7XG4gICAgfSk7XG4gIH1cblxuICBhc3luYyByZW5kZXJUb0NhbnZhcyhvcHRpb25zOiBSZW5kZXJPcHRpb25zPFJlbmRlclRvQ2FudmFzT3B0aW9ucz4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBsZXQgc2Vzc2lvbjogUmVuZGVyU2Vzc2lvbjtcbiAgICBsZXQgcmVuZGVyUGFnZVJlc3VsdHM6IFJlbmRlckNhbnZhc1Jlc3VsdFtdO1xuICAgIGNvbnN0IG1vdW50Q29udGFpbmVyID0gb3B0aW9ucy5jb250YWluZXI7XG4gICAgbW91bnRDb250YWluZXIuc3R5bGUudmlzaWJpbGl0eSA9ICdoaWRkZW4nO1xuXG4gICAgY29uc3QgZG9SZW5kZXJEaXNwbGF5TGF5ZXIgPSBhc3luYyAoXG4gICAgICBjYW52YXNMaXN0OiBIVE1MQ2FudmFzRWxlbWVudFtdLFxuICAgICAgcmVzZXRMYXlvdXQ6ICgpID0+IHZvaWQsXG4gICAgKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICByZW5kZXJQYWdlUmVzdWx0cyA9IGF3YWl0IHRoaXMucmVuZGVyRGlzcGxheUxheWVyKHNlc3Npb24sIGNhbnZhc0xpc3QsIG9wdGlvbnMpO1xuICAgICAgICByZXNldExheW91dCgpO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgbW91bnRDb250YWluZXIuc3R5bGUudmlzaWJpbGl0eSA9ICd2aXNpYmxlJztcbiAgICAgIH1cbiAgICB9O1xuXG4gICAgcmV0dXJuIHRoaXMud2l0aGluT3B0aW9uU2Vzc2lvbihvcHRpb25zLCBhc3luYyBzZXNzaW9uUmVmID0+IHtcbiAgICAgIHNlc3Npb24gPSBzZXNzaW9uUmVmO1xuICAgICAgaWYgKHNlc3Npb25ba09iamVjdF0ucGFnZXNfaW5mby5wYWdlX2NvdW50ID09PSAwKSB7XG4gICAgICAgIHRocm93IG5ldyBFcnJvcihgTm8gcGFnZSBmb3VuZCBpbiBzZXNzaW9uYCk7XG4gICAgICB9XG5cbiAgICAgIGlmIChvcHRpb25zLnBpeGVsUGVyUHQgIT09IHVuZGVmaW5lZCAmJiBvcHRpb25zLnBpeGVsUGVyUHQgPD0gMCkge1xuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICAgICAgJ0ludmFsaWQgdHlwc3QuUmVuZGVyT3B0aW9ucy5waXhlbFBlclB0LCBzaG91bGQgYmUgYSBwb3NpdGl2ZSBudW1iZXIgJyArXG4gICAgICAgICAgICBvcHRpb25zLnBpeGVsUGVyUHQsXG4gICAgICAgICk7XG4gICAgICB9XG5cbiAgICAgIGxldCBiYWNrZ3JvdW5kQ29sb3IgPSBvcHRpb25zLmJhY2tncm91bmRDb2xvcjtcbiAgICAgIGlmIChiYWNrZ3JvdW5kQ29sb3IgIT09IHVuZGVmaW5lZCkge1xuICAgICAgICBpZiAoIS9eI1swLTlhLWZdezZ9JC8udGVzdChiYWNrZ3JvdW5kQ29sb3IpKSB7XG4gICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgICAgICAgJ0ludmFsaWQgdHlwc3QuYmFja2dyb3VuZENvbG9yIGNvbG9yIGZvciBtYXRjaGluZyBeIz9bMC05YS1mXXs2fSQgJyArIGJhY2tncm91bmRDb2xvcixcbiAgICAgICAgICApO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIHNlc3Npb24ucGl4ZWxQZXJQdCA9IG9wdGlvbnMucGl4ZWxQZXJQdCA/PyBUeXBzdERlZmF1bHRQYXJhbXMuUElYRUxfUEVSX1BUO1xuICAgICAgc2Vzc2lvbi5iYWNrZ3JvdW5kQ29sb3IgPSBiYWNrZ3JvdW5kQ29sb3IgPz8gJyNmZmZmZmYnO1xuXG4gICAgICBjb25zdCB0ID0gcGVyZm9ybWFuY2Uubm93KCk7XG5cbiAgICAgIGNvbnN0IHBhZ2VWaWV3ID0gbmV3IFJlbmRlclZpZXcoXG4gICAgICAgIHRoaXMucmV0cmlldmVQYWdlc0luZm9Gcm9tU2Vzc2lvbihzZXNzaW9uKSxcbiAgICAgICAgbW91bnRDb250YWluZXIsXG4gICAgICAgIG9wdGlvbnMsXG4gICAgICApO1xuICAgICAgY29uc3QgdDIgPSBwZXJmb3JtYW5jZS5ub3coKTtcblxuICAgICAgY29uc29sZS5sb2coYGxheWVyIHVzZWQ6IHJldHJpZXZlID0gJHsodDIgLSB0KS50b0ZpeGVkKDEpfW1zYCk7XG5cbiAgICAgIGF3YWl0IGRvUmVuZGVyRGlzcGxheUxheWVyKHBhZ2VWaWV3LmNhbnZhc0xpc3QsICgpID0+IHBhZ2VWaWV3LnJlc2V0TGF5b3V0KCkpO1xuICAgICAgdGhpcy5yZW5kZXJUZXh0TGF5ZXIocGFnZVZpZXcudGV4dExheWVyTGlzdCwgcmVuZGVyUGFnZVJlc3VsdHMpO1xuXG4gICAgICByZXR1cm47XG4gICAgfSk7XG4gIH1cblxuICBjcmVhdGVNb2R1bGUoYj86IFVpbnQ4QXJyYXkpOiBQcm9taXNlPFJlbmRlclNlc3Npb24+IHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKFxuICAgICAgbmV3IFJlbmRlclNlc3Npb24oXG4gICAgICAgIHRoaXMsXG4gICAgICAgIHRoaXMucmVuZGVyZXIuY3JlYXRlX3Nlc3Npb24oXG4gICAgICAgICAgYiAmJlxuICAgICAgICAgICAgdGhpcy5jcmVhdGVPcHRpb25zVG9SdXN0KHtcbiAgICAgICAgICAgICAgZm9ybWF0OiAndmVjdG9yJyxcbiAgICAgICAgICAgICAgYXJ0aWZhY3RDb250ZW50OiBiLFxuICAgICAgICAgICAgfSksXG4gICAgICAgICksXG4gICAgICApLFxuICAgICk7XG4gIH1cblxuICBhc3luYyBjcmVhdGVXb3JrZXJWMCh3b3JrZXI6IFdvcmtlcikge1xuICAgIHJldHVybiBuZXcgVHlwc3RXb3JrZXIodGhpcywgYXdhaXQgdGhpcy5yZW5kZXJlci5jcmVhdGVfd29ya2VyKHdvcmtlcikpO1xuICB9XG5cbiAgd29ya2VyQnJpZGdlKCkge1xuICAgIHJldHVybiB0aGlzLnJlbmRlcmVyLmNyZWF0ZV93b3JrZXJfYnJpZGdlKCk7XG4gIH1cblxuICByZW5kZXJTdmcob3B0aW9uczogUmVuZGVyT3B0aW9uczxSZW5kZXJTdmdPcHRpb25zPiwgY29udGFpbmVyPzogYW55KTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICBpZiAob3B0aW9ucyBpbnN0YW5jZW9mIFJlbmRlclNlc3Npb24gfHwgY29udGFpbmVyKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ3JlbW92ZWQgYXBpLCBwbGVhc2UgdXNlIHJlbmRlclRvU3ZnKHsgcmVuZGVyU2Vzc2lvbiwgY29udGFpbmVyIH0pIGluc3RlYWQnKTtcbiAgICB9XG5cbiAgICByZXR1cm4gdGhpcy53aXRoaW5PcHRpb25TZXNzaW9uKG9wdGlvbnMsIGFzeW5jIHNlc3Npb25SZWYgPT4ge1xuICAgICAgbGV0IHBhcnRzOiBudW1iZXIgfCB1bmRlZmluZWQgPSB1bmRlZmluZWQ7XG4gICAgICBpZiAob3B0aW9ucy5kYXRhX3NlbGVjdGlvbikge1xuICAgICAgICBwYXJ0cyA9IDA7XG4gICAgICAgIGlmIChvcHRpb25zLmRhdGFfc2VsZWN0aW9uLmJvZHkpIHtcbiAgICAgICAgICBwYXJ0cyB8PSAxIDw8IDA7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG9wdGlvbnMuZGF0YV9zZWxlY3Rpb24uZGVmcykge1xuICAgICAgICAgIHBhcnRzIHw9IDEgPDwgMTtcbiAgICAgICAgfVxuICAgICAgICBpZiAob3B0aW9ucy5kYXRhX3NlbGVjdGlvbi5jc3MpIHtcbiAgICAgICAgICBwYXJ0cyB8PSAxIDw8IDI7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG9wdGlvbnMuZGF0YV9zZWxlY3Rpb24uanMpIHtcbiAgICAgICAgICBwYXJ0cyB8PSAxIDw8IDM7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh0aGlzLnJlbmRlcmVyLnN2Z19kYXRhKHNlc3Npb25SZWZba09iamVjdF0sIHBhcnRzKSk7XG4gICAgfSk7XG4gIH1cblxuICByZW5kZXJTdmdEaWZmKG9wdGlvbnM6IFJlbmRlckluU2Vzc2lvbk9wdGlvbnM8UmVuZGVyU3ZnT3B0aW9ucz4pOiBzdHJpbmcge1xuICAgIGlmICghb3B0aW9ucy53aW5kb3cpIHtcbiAgICAgIHJldHVybiB0aGlzLnJlbmRlcmVyLnJlbmRlcl9zdmdfZGlmZihcbiAgICAgICAgKG9wdGlvbnMucmVuZGVyU2Vzc2lvbiBhcyBhbnkpW2tPYmplY3RdLFxuICAgICAgICAwLFxuICAgICAgICAwLFxuICAgICAgICAxZTMzLFxuICAgICAgICAxZTMzLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICByZXR1cm4gdGhpcy5yZW5kZXJlci5yZW5kZXJfc3ZnX2RpZmYoXG4gICAgICAob3B0aW9ucy5yZW5kZXJTZXNzaW9uIGFzIGFueSlba09iamVjdF0sXG4gICAgICBvcHRpb25zLndpbmRvdy5sby54LFxuICAgICAgb3B0aW9ucy53aW5kb3cubG8ueSxcbiAgICAgIG9wdGlvbnMud2luZG93LmhpLngsXG4gICAgICBvcHRpb25zLndpbmRvdy5oaS55LFxuICAgICk7XG4gIH1cblxuICByZW5kZXJUb1N2ZyhvcHRpb25zOiBSZW5kZXJPcHRpb25zPFJlbmRlclRvU3ZnT3B0aW9ucz4pOiBQcm9taXNlPGJvb2xlYW4+IHtcbiAgICByZXR1cm4gdGhpcy53aXRoaW5PcHRpb25TZXNzaW9uKG9wdGlvbnMsIGFzeW5jIHNlc3Npb25SZWYgPT4ge1xuICAgICAgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh0aGlzLnJlbmRlcmVyLnJlbmRlcl9zdmcoc2Vzc2lvblJlZltrT2JqZWN0XSwgb3B0aW9ucy5jb250YWluZXIpKTtcbiAgICB9KTtcbiAgfVxuXG4gIGdldEN1c3RvbVYxKG9wdGlvbnM6IFJlbmRlckluU2Vzc2lvbk9wdGlvbnM8e30+KTogUHJvbWlzZTxhbnk+IHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHRoaXMucmVuZGVyZXIuZ2V0X2N1c3RvbXMob3B0aW9ucy5yZW5kZXJTZXNzaW9uW2tPYmplY3RdKSk7XG4gIH1cblxuICByZXNldFNlc3Npb24oc2Vzc2lvbjogUmVuZGVyU2Vzc2lvbik6IHZvaWQge1xuICAgIHJldHVybiB0aGlzLnJlbmRlcmVyLnJlc2V0KHNlc3Npb25ba09iamVjdF0pO1xuICB9XG5cbiAgbWFuaXB1bGF0ZURhdGEob3B0czogUmVuZGVySW5TZXNzaW9uT3B0aW9uczxNYW5pcHVsYXRlRGF0YU9wdGlvbnM+KTogdm9pZCB7XG4gICAgcmV0dXJuIHRoaXMucmVuZGVyZXIubWFuaXB1bGF0ZV9kYXRhKFxuICAgICAgKG9wdHMucmVuZGVyU2Vzc2lvbiBhcyBhbnkpW2tPYmplY3RdIGFzIHR5cHN0LlJlbmRlclNlc3Npb24sXG4gICAgICBvcHRzLmFjdGlvbiA/PyAncmVzZXQnLFxuICAgICAgb3B0cy5kYXRhLFxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIHdpdGhpbk9wdGlvblNlc3Npb248VD4oXG4gICAgb3B0aW9uczogUmVuZGVyT3B0aW9uczxhbnk+LFxuICAgIGZuOiAoc2Vzc2lvbjogUmVuZGVyU2Vzc2lvbikgPT4gUHJvbWlzZTxUPixcbiAgKTogUHJvbWlzZTxUPiB7XG4gICAgZnVuY3Rpb24gaXNSZW5kZXJCeUNvbnRlbnRPcHRpb24ob3B0aW9uczogUmVuZGVyT3B0aW9uczxhbnk+KTogb3B0aW9ucyBpcyBDcmVhdGVTZXNzaW9uT3B0aW9ucyB7XG4gICAgICByZXR1cm4gJ2FydGlmYWN0Q29udGVudCcgaW4gb3B0aW9ucztcbiAgICB9XG5cbiAgICBpZiAoJ3JlbmRlclNlc3Npb24nIGluIG9wdGlvbnMpIHtcbiAgICAgIHJldHVybiBmbihvcHRpb25zLnJlbmRlclNlc3Npb24gYXMgUmVuZGVyU2Vzc2lvbik7XG4gICAgfVxuXG4gICAgaWYgKGlzUmVuZGVyQnlDb250ZW50T3B0aW9uKG9wdGlvbnMpKSB7XG4gICAgICAvLyB0b2RvOiByZW1vdmUgYW55XG4gICAgICByZXR1cm4gdGhpcy5ydW5XaXRoU2Vzc2lvbihvcHRpb25zIGFzIGFueSwgZm4gYXMgYW55KTtcbiAgICB9XG5cbiAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICAnSW52YWxpZCByZW5kZXIgb3B0aW9ucywgc2hvdWxkIGJlIG9uZSBvZiBSZW5kZXJCeUNvbnRlbnRPcHRpb25zfFJlbmRlckJ5U2Vzc2lvbk9wdGlvbnMnLFxuICAgICk7XG4gIH1cblxuICBhc3luYyBydW5XaXRoU2Vzc2lvbjxUPihmbjogKHNlc3Npb246IFJlbmRlclNlc3Npb24pID0+IFByb21pc2U8VD4pOiBQcm9taXNlPFQ+O1xuICBydW5XaXRoU2Vzc2lvbjxUPihcbiAgICBvcHRpb25zOiBDcmVhdGVTZXNzaW9uT3B0aW9ucyxcbiAgICBmbjogKHNlc3Npb246IFJlbmRlclNlc3Npb24pID0+IFByb21pc2U8VD4sXG4gICk6IFByb21pc2U8VD47XG4gIGFzeW5jIHJ1bldpdGhTZXNzaW9uPFQ+KGFyZzE6IGFueSwgYXJnMj86IGFueSk6IFByb21pc2U8VD4ge1xuICAgIGxldCBvcHRpb25zOiBQYXJ0aWFsPENyZWF0ZVNlc3Npb25PcHRpb25zPiB8IHVuZGVmaW5lZCA9IGFyZzE7XG4gICAgbGV0IGZuOiAoc2Vzc2lvbjogUmVuZGVyU2Vzc2lvbikgPT4gUHJvbWlzZTxUPiA9IGFyZzI7XG5cbiAgICBpZiAoIWFyZzIpIHtcbiAgICAgIG9wdGlvbnMgPSB1bmRlZmluZWQ7XG4gICAgICBmbiA9IGFyZzE7XG4gICAgfVxuXG4gICAgY29uc3Qgc2Vzc2lvbiA9IHRoaXMucmVuZGVyZXIuY3JlYXRlX3Nlc3Npb24oXG4gICAgICAvKiBtb3ZlZCAqLyBvcHRpb25zICYmIHRoaXMuY3JlYXRlT3B0aW9uc1RvUnVzdChvcHRpb25zKSxcbiAgICApO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmbihuZXcgUmVuZGVyU2Vzc2lvbih0aGlzLCBzZXNzaW9uKSk7XG4gICAgICBzZXNzaW9uLmZyZWUoKTtcbiAgICAgIHJldHVybiByZXM7XG4gICAgfSBjYXRjaCAoZSkge1xuICAgICAgc2Vzc2lvbi5mcmVlKCk7XG4gICAgICB0aHJvdyBlO1xuICAgIH1cbiAgfVxufVxuIl19