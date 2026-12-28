/**
 * this mark is used to identify the beforeBuild stage
 * @description will not be used in runtime code
 */
const BeforeBuildSymbol = Symbol('beforeBuild');
/** @internal */
const _textFonts = [
    'DejaVuSansMono-Bold.ttf',
    'DejaVuSansMono-BoldOblique.ttf',
    'DejaVuSansMono-Oblique.ttf',
    'DejaVuSansMono.ttf',
    'LibertinusSerif-Bold.otf',
    'LibertinusSerif-BoldItalic.otf',
    'LibertinusSerif-Italic.otf',
    'LibertinusSerif-Regular.otf',
    'LibertinusSerif-Semibold.otf',
    'LibertinusSerif-SemiboldItalic.otf',
    'NewCM10-Bold.otf',
    'NewCM10-BoldItalic.otf',
    'NewCM10-Italic.otf',
    'NewCM10-Regular.otf',
    'NewCMMath-Bold.otf',
    'NewCMMath-Book.otf',
    'NewCMMath-Regular.otf',
];
/** @internal */
const _cjkFonts = [
    'InriaSerif-Bold.ttf',
    'InriaSerif-BoldItalic.ttf',
    'InriaSerif-Italic.ttf',
    'InriaSerif-Regular.ttf',
    'Roboto-Regular.ttf',
    'NotoSerifCJKsc-Regular.otf',
];
/** @internal */
const _emojiFonts = [
    'TwitterColorEmoji.ttf',
    'NotoColorEmoji-Regular-COLR.subset.ttf',
    'NotoColorEmoji-Regular-CBDT.subset.ttf',
];
/**
 * disable default font assets
 */
export function disableDefaultFontAssets() {
    return loadFonts([], { assets: false });
}
/**
 * preload font assets
 */
export function preloadFontAssets(options) {
    return loadFonts([], options);
}
export function _resolveAssets(options) {
    const fonts = [];
    if (options &&
        options?.assets !== false &&
        options?.assets?.length &&
        options?.assets?.length > 0) {
        let defaultPrefix = {
            text: 'https://cdn.jsdelivr.net/gh/typst/typst-assets@v0.13.1/files/fonts/',
            _: 'https://cdn.jsdelivr.net/gh/typst/typst-dev-assets@v0.15.0/files/fonts/',
        };
        let assetUrlPrefix = options.assetUrlPrefix ?? defaultPrefix;
        if (typeof assetUrlPrefix === 'string') {
            assetUrlPrefix = { _: assetUrlPrefix };
        }
        else {
            assetUrlPrefix = { ...defaultPrefix, ...assetUrlPrefix };
        }
        for (const key of Object.keys(assetUrlPrefix)) {
            const u = assetUrlPrefix[key];
            if (u[u.length - 1] !== '/') {
                assetUrlPrefix[key] = u + '/';
            }
        }
        const prefix = (asset, f) => f.map(font => (assetUrlPrefix[asset] || assetUrlPrefix['_']) + font);
        for (const asset of options.assets) {
            switch (asset) {
                case 'text':
                    fonts.push(...prefix(asset, _textFonts));
                    break;
                case 'cjk':
                    fonts.push(...prefix(asset, _cjkFonts));
                    break;
                case 'emoji':
                    fonts.push(...prefix(asset, _emojiFonts));
                    break;
            }
        }
    }
    return fonts;
}
/**
 * @deprecated use {@link loadFonts} instead
 */
export function preloadRemoteFonts(userFonts, options) {
    return loadFonts(userFonts, options);
}
/**
 * load fonts
 *
 * @param fonts - url path to font files
 * @returns {BeforeBuildFn}
 * @example
 * ```ts
 * // preLoad fonts from remote url (because finto info is not provided)
 * import { init, loadFonts } from 'typst';
 * init({
 *   beforeBuild: [
 *     loadFonts([
 *      'https://fonts.gstatic.com/s/roboto/v27/KFOmCnqEu92Fr1Mu4mxKKTU1Kg.woff2', // remote url
 *      'dist/fonts/Roboto-Regular.ttf', // relative to the root of the website
 *     ]),
 *   ],
 * });
 * ```
 * @example
 * ```ts
 * // lazily Load fonts from remote url. The font information is obtained by `getFontInfo`
 * import { init, loadFonts } from 'typst';
 * init({
 *   beforeBuild: [
 *     loadFonts([
 *      {
 *        info: [...]
 *        url: 'https://fonts.gstatic.com/s/roboto/v27/KFOmCnqEu92Fr1Mu4mxKKTU1Kg.woff2';
 *      }
 *     ]),
 *   ],
 * });
 * ```
 */
export function loadFonts(userFonts, options) {
    const assetFonts = _resolveAssets(options);
    const loader = async (_, { ref, builder }) => {
        if (options?.fetcher) {
            ref.setFetcher(options.fetcher);
        }
        await ref.loadFonts(builder, [...userFonts, ...assetFonts]);
    };
    loader._preloadRemoteFontOptions = options;
    loader._kind = 'fontLoader';
    return loader;
}
/**
 * preload system fonts
 * @param byFamily - filter system fonts to preload by family name
 * @returns {BeforeBuildFn}
 * @example
 * ```typescript
 * import { init, preloadSystemFonts } from 'typst';
 * init({
 *   beforeBuild: [
 *     preloadSystemFonts({
 *       byFamily: ['Roboto'], // preload fonts by family name
 *     }),
 *   ],
 * });
 * ```
 */
export function preloadSystemFonts({ byFamily }) {
    return async (_, { builder }) => {
        const t = performance.now();
        if ('queryLocalFonts' in window) {
            const fonts = await window.queryLocalFonts();
            byFamily = byFamily ?? [];
            for (const font of fonts) {
                if (!byFamily.includes(font.family)) {
                    continue;
                }
                const data = await (await font.blob()).arrayBuffer();
                await builder.add_raw_font(new Uint8Array(data));
            }
        }
        const t2 = performance.now();
        console.log('preload system font time used:', t2 - t);
    };
}
/**
 * (compile only) set pacoage registry
 *
 * @param accessModel: when compiling, the pacoage registry is used to access the
 * data of files
 * @returns {BeforeBuildFn}
 */
export function withPackageRegistry(packageRegistry) {
    return async (_, { builder }) => {
        return new Promise(resolve => {
            builder.set_package_registry(packageRegistry, function (spec) {
                return packageRegistry.resolve(spec, this);
            });
            resolve();
        });
    };
}
/**
 * (compile only) set access model
 *
 * @param accessModel: when compiling, the access model is used to access the
 * data of files
 * @returns {BeforeBuildFn}
 */
export function withAccessModel(accessModel) {
    return async (_, ctx) => {
        if (ctx.alreadySetAccessModel) {
            throw new Error(`already set some assess model before: ${ctx.alreadySetAccessModel.constructor?.name}(${ctx.alreadySetAccessModel})`);
        }
        ctx.alreadySetAccessModel = accessModel;
        return new Promise(resolve => {
            ctx.builder.set_access_model(accessModel, (path) => {
                const lastModified = accessModel.getMTime(path);
                if (lastModified) {
                    return lastModified.getTime();
                }
                return 0;
            }, (path) => {
                return accessModel.isFile(path) || false;
            }, (path) => {
                return accessModel.getRealPath(path) || path;
            }, (path) => {
                return accessModel.readAll(path);
            });
            resolve();
        });
    };
}
// todo: search browser
// searcher.search_browser().await?;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoib3B0aW9ucy5pbml0Lm1qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uL3NyYy9vcHRpb25zLmluaXQubXRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQWFBOzs7R0FHRztBQUNILE1BQU0saUJBQWlCLEdBQWtCLE1BQU0sQ0FBQyxhQUFhLENBQUMsQ0FBQztBQTREL0QsZ0JBQWdCO0FBQ2hCLE1BQU0sVUFBVSxHQUFhO0lBQzNCLHlCQUF5QjtJQUN6QixnQ0FBZ0M7SUFDaEMsNEJBQTRCO0lBQzVCLG9CQUFvQjtJQUNwQiwwQkFBMEI7SUFDMUIsZ0NBQWdDO0lBQ2hDLDRCQUE0QjtJQUM1Qiw2QkFBNkI7SUFDN0IsOEJBQThCO0lBQzlCLG9DQUFvQztJQUNwQyxrQkFBa0I7SUFDbEIsd0JBQXdCO0lBQ3hCLG9CQUFvQjtJQUNwQixxQkFBcUI7SUFDckIsb0JBQW9CO0lBQ3BCLG9CQUFvQjtJQUNwQix1QkFBdUI7Q0FDeEIsQ0FBQztBQUNGLGdCQUFnQjtBQUNoQixNQUFNLFNBQVMsR0FBYTtJQUMxQixxQkFBcUI7SUFDckIsMkJBQTJCO0lBQzNCLHVCQUF1QjtJQUN2Qix3QkFBd0I7SUFDeEIsb0JBQW9CO0lBQ3BCLDRCQUE0QjtDQUM3QixDQUFDO0FBQ0YsZ0JBQWdCO0FBQ2hCLE1BQU0sV0FBVyxHQUFhO0lBQzVCLHVCQUF1QjtJQUN2Qix3Q0FBd0M7SUFDeEMsd0NBQXdDO0NBQ3pDLENBQUM7QUFtQ0Y7O0dBRUc7QUFDSCxNQUFNLFVBQVUsd0JBQXdCO0lBQ3RDLE9BQU8sU0FBUyxDQUFDLEVBQUUsRUFBRSxFQUFFLE1BQU0sRUFBRSxLQUFLLEVBQUUsQ0FBQyxDQUFDO0FBQzFDLENBQUM7QUFFRDs7R0FFRztBQUNILE1BQU0sVUFBVSxpQkFBaUIsQ0FBQyxPQUFpQztJQUNqRSxPQUFPLFNBQVMsQ0FBQyxFQUFFLEVBQUUsT0FBTyxDQUFDLENBQUM7QUFDaEMsQ0FBQztBQUVELE1BQU0sVUFBVSxjQUFjLENBQUMsT0FBZ0M7SUFDN0Qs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T0FBTyxXQUFXLENBQUMsTUFBTSxDQUFDLElBQUksQ0FBQyxJQUFJLEtBQUssQ0FBQztZQUMzQyxDQUFDLEVBQ0QsQ0FBQyxJQUFZLEVBQUUsRUFBRTtnQkFDZixPQUFPLFdBQVcsQ0FBQyxXQUFXLENBQUMsSUFBSSxDQUFDLElBQUksSUFBSSxDQUFDO1lBQy9DLENBQUMsRUFDRCxDQUFDLElBQVksRUFBRSxFQUFFO2dCQUNmLE9BQU8sV0FBVyxDQUFDLE9BQU8sQ0FBQyxJQUFJLENBQUMsQ0FBQztZQUNuQyxDQUFDLENBQ0YsQ0FBQztZQUNGLE9BQU8sRUFBRSxDQUFDO1FBQ1osQ0FBQyxDQUFDLENBQUM7SUFDTCxDQUFDLENBQUM7QUFDSixDQUFDO0FBbUJELHVCQUF1QjtBQUN2QixvQ0FBb0MiLCJzb3VyY2VzQ29udGVudCI6WyIvLyBAdHMtaWdub3JlXG5pbXBvcnQgdHlwZSAqIGFzIHR5cHN0UmVuZGVyZXIgZnJvbSAnQG15cmlhZGRyZWFtaW4vdHlwc3QtdHMtcmVuZGVyZXInO1xuaW1wb3J0IHR5cGUgKiBhcyB0eXBzdENvbXBpbGVyIGZyb20gJ0BteXJpYWRkcmVhbWluL3R5cHN0LXRzLXdlYi1jb21waWxlcic7XG5pbXBvcnQgdHlwZSB7IEZzQWNjZXNzTW9kZWwsIFBhY2thZ2VSZWdpc3RyeSwgUGFja2FnZVNwZWMgfSBmcm9tICcuL2ludGVybmFsLnR5cGVzLm1qcyc7XG5pbXBvcnQgdHlwZSB7IFdlYkFzc2VtYmx5TW9kdWxlUmVmIH0gZnJvbSAnLi93YXNtLm1qcyc7XG5cbi8qKlxuICogc3RhZ2VkIG9wdGlvbnMgZnVuY3Rpb25cbiAqIEB0ZW1wbGF0ZSBTIC0gc3RhZ2UgbWFya1xuICogQHRlbXBsYXRlIFQgLSBjb250ZXh0IHR5cGVcbiAqL1xuZXhwb3J0IHR5cGUgU3RhZ2VkT3B0Rm48UyBleHRlbmRzIHN5bWJvbCwgVCA9IGFueT4gPSAoczogUywgdDogVCkgPT4gUHJvbWlzZTx2b2lkPjtcblxuLyoqXG4gKiB0aGlzIG1hcmsgaXMgdXNlZCB0byBpZGVudGlmeSB0aGUgYmVmb3JlQnVpbGQgc3RhZ2VcbiAqIEBkZXNjcmlwdGlvbiB3aWxsIG5vdCBiZSB1c2VkIGluIHJ1bnRpbWUgY29kZVxuICovXG5jb25zdCBCZWZvcmVCdWlsZFN5bWJvbDogdW5pcXVlIHN5bWJvbCA9IFN5bWJvbCgnYmVmb3JlQnVpbGQnKTtcblxuLyoqXG4gKiB0aGlzIG1hcmsgaXMgdXNlZCB0byBpZGVudGlmeSB0aGUgYmVmb3JlQnVpbGQgc3RhZ2VcbiAqIEBkZXNjcmlwdGlvbiBjYW5ub3QgYmUgY3JlYXRlZCBieSBhbnkgcnVudGltZSBjb2RlXG4gKi9cbmV4cG9ydCB0eXBlIEJlZm9yZUJ1aWxkTWFyayA9IHR5cGVvZiBCZWZvcmVCdWlsZFN5bWJvbDtcblxuLyoqXG4gKiBiZWZvcmUgYnVpbGQgc3RhZ2VcbiAqIEBkZXNjcmlwdGlvbiBwb3NzaWJsZSBjcmVhdGVkIGJ5OlxuICogICAtIGxvYWRGb250c1xuICogICAtIHByZWxvYWRTeXN0ZW1Gb250c1xuICogICAtIHdpdGhBY2Nlc3NNb2RlbFxuICogICAtIHdpdGhQYWNrYWdlUmVnaXN0cnlcbiAqL1xuZXhwb3J0IHR5cGUgQmVmb3JlQnVpbGRGbiA9IFN0YWdlZE9wdEZuPEJlZm9yZUJ1aWxkTWFyaz47XG5cbi8qKlxuICpcbiAqIEBwcm9wZXJ0eSB7QmVmb3JlQnVpbGRGbltdfSBiZWZvcmVCdWlsZCAtIGNhbGxiYWNrcyBiZWZvcmUgYnVpbGQgc3RhZ2VcbiAqL1xuZXhwb3J0IGludGVyZmFjZSBJbml0T3B0aW9ucyB7XG4gIC8qKlxuICAgKiBjYWxsYmFja3MgYmVmb3JlIGJ1aWxkIHN0YWdlXG4gICAqXG4gICAqIGJlZm9yZSBidWlsZCBzdGFnZSwgdGhlIHJlZ2lzdGVyZWQgZnVuY3Rpb25zIHdpbGwgYmUgZXhlY3V0ZWQgaW4gb3JkZXJcbiAgICogcG9zc2libGUgb3B0aW9uczpcbiAgICogLSBsb2FkRm9udHNcbiAgICogLSBwcmVsb2FkU3lzdGVtRm9udHNcbiAgICogLSB3aXRoQWNjZXNzTW9kZWxcbiAgICovXG4gIGJlZm9yZUJ1aWxkOiBCZWZvcmVCdWlsZEZuW107XG5cbiAgLyoqXG4gICAqIGNhbGxiYWNrcyB0byBmZXRjaCB0aGUgd2FzbSBtb2R1bGUgd3JhcHBlclxuICAgKi9cbiAgZ2V0V3JhcHBlcj8oKTogUHJvbWlzZTxhbnk+O1xuXG4gIC8qKlxuICAgKiBjYWxsYmFja3MgdG8gZmV0Y2ggdGhlIHdhc20gbW9kdWxlXG4gICAqXG4gICAqIFRoZXJlIGFyZSBtYW55IHdheXMgdG8gcHJvdmlkZSBhIHdhc20gbW9kdWxlLCBzZWVcbiAgICoge0BsaW5rIFdlYkFzc2VtYmx5TW9kdWxlUmVmfSBmb3IgbW9yZSBkZXRhaWxzLiBJZiB5b3UgZG9uJ3QgcHJvdmlkZSBhIHdhc21cbiAgICogbW9kdWxlLCB0aGUgZGVmYXVsdCBtb2R1bGUgd2lsbCBiZSB1c2VkLlxuICAgKi9cbiAgZ2V0TW9kdWxlKCk6IFdlYkFzc2VtYmx5TW9kdWxlUmVmIHwgUHJvbWlzZTxXZWJBc3NlbWJseU1vZHVsZVJlZj47XG59XG5cbmV4cG9ydCB0eXBlIExhenlGb250ID0ge1xuICBpbmZvOiBhbnk7XG59ICYgKFxuICAgIHwge1xuICAgICAgYmxvYjogKGluZGV4OiBudW1iZXIpID0+IFVpbnQ4QXJyYXk7XG4gICAgfVxuICAgIHwge1xuICAgICAgdXJsOiBzdHJpbmc7XG4gICAgfVxuICApO1xuXG4vKiogQGludGVybmFsICovXG5jb25zdCBfdGV4dEZvbnRzOiBzdHJpbmdbXSA9IFtcbiAgJ0RlamFWdVNhbnNNb25vLUJvbGQudHRmJyxcbiAgJ0RlamFWdVNhbnNNb25vLUJvbGRPYmxpcXVlLnR0ZicsXG4gICdEZWphVnVTYW5zTW9uby1PYmxpcXVlLnR0ZicsXG4gICdEZWphVnVTYW5zTW9uby50dGYnLFxuICAnTGliZXJ0aW51c1NlcmlmLUJvbGQub3RmJyxcbiAgJ0xpYmVydGludXNTZXJpZi1Cb2xkSXRhbGljLm90ZicsXG4gICdMaWJlcnRpbnVzU2VyaWYtSXRhbGljLm90ZicsXG4gICdMaWJlcnRpbnVzU2VyaWYtUmVndWxhci5vdGYnLFxuICAnTGliZXJ0aW51c1NlcmlmLVNlbWlib2xkLm90ZicsXG4gICdMaWJlcnRpbnVzU2VyaWYtU2VtaWJvbGRJdGFsaWMub3RmJyxcbiAgJ05ld0NNMTAtQm9sZC5vdGYnLFxuICAnTmV3Q00xMC1Cb2xkSXRhbGljLm90ZicsXG4gICdOZXdDTTEwLUl0YWxpYy5vdGYnLFxuICAnTmV3Q00xMC1SZWd1bGFyLm90ZicsXG4gICdOZXdDTU1hdGgtQm9sZC5vdGYnLFxuICAnTmV3Q01NYXRoLUJvb2sub3RmJyxcbiAgJ05ld0NNTWF0aC1SZWd1bGFyLm90ZicsXG5dO1xuLyoqIEBpbnRlcm5hbCAqL1xuY29uc3QgX2Nqa0ZvbnRzOiBzdHJpbmdbXSA9IFtcbiAgJ0lucmlhU2VyaWYtQm9sZC50dGYnLFxuICAnSW5yaWFTZXJpZi1Cb2xkSXRhbGljLnR0ZicsXG4gICdJbnJpYVNlcmlmLUl0YWxpYy50dGYnLFxuICAnSW5yaWFTZXJpZi1SZWd1bGFyLnR0ZicsXG4gICdSb2JvdG8tUmVndWxhci50dGYnLFxuICAnTm90b1NlcmlmQ0pLc2MtUmVndWxhci5vdGYnLFxuXTtcbi8qKiBAaW50ZXJuYWwgKi9cbmNvbnN0IF9lbW9qaUZvbnRzOiBzdHJpbmdbXSA9IFtcbiAgJ1R3aXR0ZXJDb2xvckVtb2ppLnR0ZicsXG4gICdOb3RvQ29sb3JFbW9qaS1SZWd1bGFyLUNPTFIuc3Vic2V0LnR0ZicsXG4gICdOb3RvQ29sb3JFbW9qaS1SZWd1bGFyLUNCRFQuc3Vic2V0LnR0ZicsXG5dO1xuXG50eXBlIEF2YWlsYWJsZUZvbnRBc3NldCA9ICd0ZXh0JyB8ICdjamsnIHwgJ2Vtb2ppJztcblxuZXhwb3J0IGludGVyZmFjZSBMb2FkUmVtb3RlQXNzZXRzT3B0aW9ucyB7XG4gIC8qKlxuICAgKiBwcmVsb2FkIGZvbnQgYXNzZXRzIG9yIGRvbid0IHByZWxvYWQgYW55IGZvbnQgYXNzZXRzXG4gICAqIEBkZWZhdWx0IFsndGV4dCddXG4gICAqL1xuICBhc3NldHM/OiBBdmFpbGFibGVGb250QXNzZXRbXSB8IGZhbHNlO1xuXG4gIC8qKlxuICAgKiBjdXN0b21pemUgdXJsIHByZWZpeCBmb3IgZGVmYXVsdCBhc3NldHMgZnJvbSByZW1vdGVcbiAgICpcbiAgICogVGhlIGRlZmF1bHQgYXNzZXRzIGFyZSBob3N0ZWQgb24gZ2l0aHViLCB5b3UgY2FuIGRvd25sb2FkIHRoZW0gYW5kIGhvc3RcbiAgICogdGhlbSBvbiB5b3VyIG93biBzZXJ2ZXIsIHdoaWNoIGlzIG1vcmUgcHJhY3RpY2FsIGZvciBwcm9kdWN0aW9uLlxuICAgKlxuICAgKiBIb3N0ZWQgYXQ6IGh0dHBzOi8vZ2l0aHViLmNvbS9NeXJpYWQtRHJlYW1pbi90eXBzdC90cmVlL2Fzc2V0cy1mb250c1xuICAgKiBMaXN0IG9mIGFzc2V0czpcbiAgICogU2VlIHtAbGluayBfdGV4dEZvbnRzfSwge0BsaW5rIF9jamtGb250c30sIGFuZCB7QGxpbmsgX2Vtb2ppRm9udHN9XG4gICAqXG4gICAqIEBkZWZhdWx0ICdqc2RlbGl2ci11cmwgb2YgdHlwc3QtYXNzZXRzIGFuZCB0eXBzdC1kZXYtYXNzZXRzJ1xuICAgKi9cbiAgYXNzZXRVcmxQcmVmaXg/OiBzdHJpbmcgfCBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+O1xuXG4gIC8qKlxuICAgKiBjdXN0b20gZmV0Y2hlclxuICAgKiBOb3RlOiB0aGUgZGVmYXVsdCBmZXRjaGVyIGZvciBub2RlLmpzIGRvZXMgbm90IGNhY2hlIGFueSBmb250c1xuICAgKiBAZGVmYXVsdCBmZXRjaFxuICAgKi9cbiAgZmV0Y2hlcj86IHR5cGVvZiBmZXRjaDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBMb2FkUmVtb3RlRm9udHNPcHRpb25zIGV4dGVuZHMgTG9hZFJlbW90ZUFzc2V0c09wdGlvbnMgeyB9XG5cbi8qKlxuICogZGlzYWJsZSBkZWZhdWx0IGZvbnQgYXNzZXRzXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBkaXNhYmxlRGVmYXVsdEZvbnRBc3NldHMoKTogQmVmb3JlQnVpbGRGbiB7XG4gIHJldHVybiBsb2FkRm9udHMoW10sIHsgYXNzZXRzOiBmYWxzZSB9KTtcbn1cblxuLyoqXG4gKiBwcmVsb2FkIGZvbnQgYXNzZXRzXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwcmVsb2FkRm9udEFzc2V0cyhvcHRpb25zPzogTG9hZFJlbW90ZUFzc2V0c09wdGlvbnMpOiBCZWZvcmVCdWlsZEZuIHtcbiAgcmV0dXJuIGxvYWRGb250cyhbXSwgb3B0aW9ucyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBfcmVzb2x2ZUFzc2V0cyhvcHRpb25zPzogTG9hZFJlbW90ZUZvbnRzT3B0aW9ucykge1xuICBjb25zdCBmb250cyA9IFtdO1xuICBpZiAoXG4gICAgb3B0aW9ucyAmJlxuICAgIG9wdGlvbnM/LmFzc2V0cyAhPT0gZmFsc2UgJiZcbiAgICBvcHRpb25zPy5hc3NldHM/Lmxlbmd0aCAmJlxuICAgIG9wdGlvbnM/LmFzc2V0cz8ubGVuZ3RoID4gMFxuICApIHtcbiAgICBsZXQgZGVmYXVsdFByZWZpeDogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgICAgIHRleHQ6ICdodHRwczovL2Nkbi5qc2RlbGl2ci5uZXQvZ2gvdHlwc3QvdHlwc3QtYXNzZXRzQHYwLjEzLjEvZmlsZXMvZm9udHMvJyxcbiAgICAgIF86ICdodHRwczovL2Nkbi5qc2RlbGl2ci5uZXQvZ2gvdHlwc3QvdHlwc3QtZGV2LWFzc2V0c0B2MC4xNS4wL2ZpbGVzL2ZvbnRzLycsXG4gICAgfTtcbiAgICBsZXQgYXNzZXRVcmxQcmVmaXggPSBvcHRpb25zLmFzc2V0VXJsUHJlZml4ID8/IGRlZmF1bHRQcmVmaXg7XG4gICAgaWYgKHR5cGVvZiBhc3NldFVybFByZWZpeCA9PT0gJ3N0cmluZycpIHtcbiAgICAgIGFzc2V0VXJsUHJlZml4ID0geyBfOiBhc3NldFVybFByZWZpeCB9O1xuICAgIH0gZWxzZSB7XG4gICAgICBhc3NldFVybFByZWZpeCA9IHsgLi4uZGVmYXVsdFByZWZpeCwgLi4uYXNzZXRVcmxQcmVmaXggfTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoYXNzZXRVcmxQcmVmaXgpKSB7XG4gICAgICBjb25zdCB1ID0gYXNzZXRVcmxQcmVmaXhba2V5XTtcbiAgICAgIGlmICh1W3UubGVuZ3RoIC0gMV0gIT09ICcvJykge1xuICAgICAgICBhc3NldFVybFByZWZpeFtrZXldID0gdSArICcvJztcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBwcmVmaXggPSAoYXNzZXQ6IHN0cmluZywgZjogc3RyaW5nW10pID0+XG4gICAgICBmLm1hcChmb250ID0+IChhc3NldFVybFByZWZpeFthc3NldF0gfHwgYXNzZXRVcmxQcmVmaXhbJ18nXSkgKyBmb250KTtcbiAgICBmb3IgKGNvbnN0IGFzc2V0IG9mIG9wdGlvbnMuYXNzZXRzKSB7XG4gICAgICBzd2l0Y2ggKGFzc2V0KSB7XG4gICAgICAgIGNhc2UgJ3RleHQnOlxuICAgICAgICAgIGZvbnRzLnB1c2goLi4ucHJlZml4KGFzc2V0LCBfdGV4dEZvbnRzKSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIGNhc2UgJ2Nqayc6XG4gICAgICAgICAgZm9udHMucHVzaCguLi5wcmVmaXgoYXNzZXQsIF9jamtGb250cykpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICBjYXNlICdlbW9qaSc6XG4gICAgICAgICAgZm9udHMucHVzaCguLi5wcmVmaXgoYXNzZXQsIF9lbW9qaUZvbnRzKSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIGZvbnRzO1xufVxuXG4vKipcbiAqIEBkZXByZWNhdGVkIHVzZSB7QGxpbmsgbG9hZEZvbnRzfSBpbnN0ZWFkXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwcmVsb2FkUmVtb3RlRm9udHMoXG4gIHVzZXJGb250czogKHN0cmluZyB8IFVpbnQ4QXJyYXkpW10sXG4gIG9wdGlvbnM/OiBMb2FkUmVtb3RlRm9udHNPcHRpb25zLFxuKTogQmVmb3JlQnVpbGRGbiB7XG4gIHJldHVybiBsb2FkRm9udHModXNlckZvbnRzLCBvcHRpb25zKTtcbn1cblxuLyoqXG4gKiBsb2FkIGZvbnRzXG4gKlxuICogQHBhcmFtIGZvbnRzIC0gdXJsIHBhdGggdG8gZm9udCBmaWxlc1xuICogQHJldHVybnMge0JlZm9yZUJ1aWxkRm59XG4gKiBAZXhhbXBsZVxuICogYGBgdHNcbiAqIC8vIHByZUxvYWQgZm9udHMgZnJvbSByZW1vdGUgdXJsIChiZWNhdXNlIGZpbnRvIGluZm8gaXMgbm90IHByb3ZpZGVkKVxuICogaW1wb3J0IHsgaW5pdCwgbG9hZEZvbnRzIH0gZnJvbSAndHlwc3QnO1xuICogaW5pdCh7XG4gKiAgIGJlZm9yZUJ1aWxkOiBbXG4gKiAgICAgbG9hZEZvbnRzKFtcbiAqICAgICAgJ2h0dHBzOi8vZm9udHMuZ3N0YXRpYy5jb20vcy9yb2JvdG8vdjI3L0tGT21DbnFFdTkyRnIxTXU0bXhLS1RVMUtnLndvZmYyJywgLy8gcmVtb3RlIHVybFxuICogICAgICAnZGlzdC9mb250cy9Sb2JvdG8tUmVndWxhci50dGYnLCAvLyByZWxhdGl2ZSB0byB0aGUgcm9vdCBvZiB0aGUgd2Vic2l0ZVxuICogICAgIF0pLFxuICogICBdLFxuICogfSk7XG4gKiBgYGBcbiAqIEBleGFtcGxlXG4gKiBgYGB0c1xuICogLy8gbGF6aWx5IExvYWQgZm9udHMgZnJvbSByZW1vdGUgdXJsLiBUaGUgZm9udCBpbmZvcm1hdGlvbiBpcyBvYnRhaW5lZCBieSBgZ2V0Rm9udEluZm9gXG4gKiBpbXBvcnQgeyBpbml0LCBsb2FkRm9udHMgfSBmcm9tICd0eXBzdCc7XG4gKiBpbml0KHtcbiAqICAgYmVmb3JlQnVpbGQ6IFtcbiAqICAgICBsb2FkRm9udHMoW1xuICogICAgICB7XG4gKiAgICAgICAgaW5mbzogWy4uLl1cbiAqICAgICAgICB1cmw6ICdodHRwczovL2ZvbnRzLmdzdGF0aWMuY29tL3Mvcm9ib3RvL3YyNy9LRk9tQ25xRXU5MkZyMU11NG14S0tUVTFLZy53b2ZmMic7XG4gKiAgICAgIH1cbiAqICAgICBdKSxcbiAqICAgXSxcbiAqIH0pO1xuICogYGBgXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBsb2FkRm9udHMoXG4gIHVzZXJGb250czogKHN0cmluZyB8IFVpbnQ4QXJyYXkgfCBMYXp5Rm9udClbXSxcbiAgb3B0aW9ucz86IExvYWRSZW1vdGVGb250c09wdGlvbnMsXG4pOiBCZWZvcmVCdWlsZEZuIHtcbiAgY29uc3QgYXNzZXRGb250cyA9IF9yZXNvbHZlQXNzZXRzKG9wdGlvbnMpO1xuICBjb25zdCBsb2FkZXIgPSBhc3luYyAoXzogQmVmb3JlQnVpbGRNYXJrLCB7IHJlZiwgYnVpbGRlciB9OiBJbml0Q29udGV4dCkgPT4ge1xuICAgIGlmIChvcHRpb25zPy5mZXRjaGVyKSB7XG4gICAgICByZWYuc2V0RmV0Y2hlcihvcHRpb25zLmZldGNoZXIpO1xuICAgIH1cbiAgICBhd2FpdCByZWYubG9hZEZvbnRzKGJ1aWxkZXIsIFsuLi51c2VyRm9udHMsIC4uLmFzc2V0Rm9udHNdKTtcbiAgfTtcbiAgbG9hZGVyLl9wcmVsb2FkUmVtb3RlRm9udE9wdGlvbnMgPSBvcHRpb25zO1xuICBsb2FkZXIuX2tpbmQgPSAnZm9udExvYWRlcic7XG4gIHJldHVybiBsb2FkZXI7XG59XG5cbi8qKlxuICogcHJlbG9hZCBzeXN0ZW0gZm9udHNcbiAqIEBwYXJhbSBieUZhbWlseSAtIGZpbHRlciBzeXN0ZW0gZm9udHMgdG8gcHJlbG9hZCBieSBmYW1pbHkgbmFtZVxuICogQHJldHVybnMge0JlZm9yZUJ1aWxkRm59XG4gKiBAZXhhbXBsZVxuICogYGBgdHlwZXNjcmlwdFxuICogaW1wb3J0IHsgaW5pdCwgcHJlbG9hZFN5c3RlbUZvbnRzIH0gZnJvbSAndHlwc3QnO1xuICogaW5pdCh7XG4gKiAgIGJlZm9yZUJ1aWxkOiBbXG4gKiAgICAgcHJlbG9hZFN5c3RlbUZvbnRzKHtcbiAqICAgICAgIGJ5RmFtaWx5OiBbJ1JvYm90byddLCAvLyBwcmVsb2FkIGZvbnRzIGJ5IGZhbWlseSBuYW1lXG4gKiAgICAgfSksXG4gKiAgIF0sXG4gKiB9KTtcbiAqIGBgYFxuICovXG5leHBvcnQgZnVuY3Rpb24gcHJlbG9hZFN5c3RlbUZvbnRzKHsgYnlGYW1pbHkgfTogeyBieUZhbWlseT86IHN0cmluZ1tdIH0pOiBCZWZvcmVCdWlsZEZuIHtcbiAgcmV0dXJuIGFzeW5jIChfLCB7IGJ1aWxkZXIgfTogSW5pdENvbnRleHQpID0+IHtcbiAgICBjb25zdCB0ID0gcGVyZm9ybWFuY2Uubm93KCk7XG5cbiAgICBpZiAoJ3F1ZXJ5TG9jYWxGb250cycgaW4gd2luZG93KSB7XG4gICAgICBjb25zdCBmb250czoge1xuICAgICAgICBmYW1pbHk6IHN0cmluZztcbiAgICAgICAgYmxvYigpOiBQcm9taXNlPEJsb2I+O1xuICAgICAgfVtdID0gYXdhaXQgKHdpbmRvdyBhcyBhbnkpLnF1ZXJ5TG9jYWxGb250cygpO1xuXG4gICAgICBieUZhbWlseSA9IGJ5RmFtaWx5ID8/IFtdO1xuXG4gICAgICBmb3IgKGNvbnN0IGZvbnQgb2YgZm9udHMpIHtcbiAgICAgICAgaWYgKCFieUZhbWlseS5pbmNsdWRlcyhmb250LmZhbWlseSkpIHtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IGRhdGE6IEFycmF5QnVmZmVyID0gYXdhaXQgKGF3YWl0IGZvbnQuYmxvYigpKS5hcnJheUJ1ZmZlcigpO1xuICAgICAgICBhd2FpdCBidWlsZGVyLmFkZF9yYXdfZm9udChuZXcgVWludDhBcnJheShkYXRhKSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgdDIgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBjb25zb2xlLmxvZygncHJlbG9hZCBzeXN0ZW0gZm9udCB0aW1lIHVzZWQ6JywgdDIgLSB0KTtcbiAgfTtcbn1cblxuLyoqXG4gKiAoY29tcGlsZSBvbmx5KSBzZXQgcGFjb2FnZSByZWdpc3RyeVxuICpcbiAqIEBwYXJhbSBhY2Nlc3NNb2RlbDogd2hlbiBjb21waWxpbmcsIHRoZSBwYWNvYWdlIHJlZ2lzdHJ5IGlzIHVzZWQgdG8gYWNjZXNzIHRoZVxuICogZGF0YSBvZiBmaWxlc1xuICogQHJldHVybnMge0JlZm9yZUJ1aWxkRm59XG4gKi9cbmV4cG9ydCBmdW5jdGlvbiB3aXRoUGFja2FnZVJlZ2lzdHJ5KHBhY2thZ2VSZWdpc3RyeTogUGFja2FnZVJlZ2lzdHJ5KTogQmVmb3JlQnVpbGRGbiB7XG4gIHJldHVybiBhc3luYyAoXywgeyBidWlsZGVyIH06IEluaXRDb250ZXh0KSA9PiB7XG4gICAgcmV0dXJuIG5ldyBQcm9taXNlKHJlc29sdmUgPT4ge1xuICAgICAgYnVpbGRlci5zZXRfcGFja2FnZV9yZWdpc3RyeShwYWNrYWdlUmVnaXN0cnksIGZ1bmN0aW9uIChzcGVjOiBQYWNrYWdlU3BlYykge1xuICAgICAgICByZXR1cm4gcGFja2FnZVJlZ2lzdHJ5LnJlc29sdmUoc3BlYywgdGhpcyk7XG4gICAgICB9KTtcbiAgICAgIHJlc29sdmUoKTtcbiAgICB9KTtcbiAgfTtcbn1cblxuLyoqXG4gKiAoY29tcGlsZSBvbmx5KSBzZXQgYWNjZXNzIG1vZGVsXG4gKlxuICogQHBhcmFtIGFjY2Vzc01vZGVsOiB3aGVuIGNvbXBpbGluZywgdGhlIGFjY2VzcyBtb2RlbCBpcyB1c2VkIHRvIGFjY2VzcyB0aGVcbiAqIGRhdGEgb2YgZmlsZXNcbiAqIEByZXR1cm5zIHtCZWZvcmVCdWlsZEZufVxuICovXG5leHBvcnQgZnVuY3Rpb24gd2l0aEFjY2Vzc01vZGVsKGFjY2Vzc01vZGVsOiBGc0FjY2Vzc01vZGVsKTogQmVmb3JlQnVpbGRGbiB7XG4gIHJldHVybiBhc3luYyAoXywgY3R4OiBJbml0Q29udGV4dCkgPT4ge1xuICAgIGlmIChjdHguYWxyZWFkeVNldEFjY2Vzc01vZGVsKSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICAgIGBhbHJlYWR5IHNldCBzb21lIGFzc2VzcyBtb2RlbCBiZWZvcmU6ICR7Y3R4LmFscmVhZHlTZXRBY2Nlc3NNb2RlbC5jb25zdHJ1Y3Rvcj8ubmFtZX0oJHtjdHguYWxyZWFkeVNldEFjY2Vzc01vZGVsfSlgLFxuICAgICAgKTtcbiAgICB9XG4gICAgY3R4LmFscmVhZHlTZXRBY2Nlc3NNb2RlbCA9IGFjY2Vzc01vZGVsO1xuICAgIHJldHVybiBuZXcgUHJvbWlzZShyZXNvbHZlID0+IHtcbiAgICAgIGN0eC5idWlsZGVyLnNldF9hY2Nlc3NfbW9kZWwoXG4gICAgICAgIGFjY2Vzc01vZGVsLFxuICAgICAgICAocGF0aDogc3RyaW5nKSA9PiB7XG4gICAgICAgICAgY29uc3QgbGFzdE1vZGlmaWVkID0gYWNjZXNzTW9kZWwuZ2V0TVRpbWUocGF0aCk7XG4gICAgICAgICAgaWYgKGxhc3RNb2RpZmllZCkge1xuICAgICAgICAgICAgcmV0dXJuIGxhc3RNb2RpZmllZC5nZXRUaW1lKCk7XG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiAwO1xuICAgICAgICB9LFxuICAgICAgICAocGF0aDogc3RyaW5nKSA9PiB7XG4gICAgICAgICAgcmV0dXJuIGFjY2Vzc01vZGVsLmlzRmlsZShwYXRoKSB8fCBmYWxzZTtcbiAgICAgICAgfSxcbiAgICAgICAgKHBhdGg6IHN0cmluZykgPT4ge1xuICAgICAgICAgIHJldHVybiBhY2Nlc3NNb2RlbC5nZXRSZWFsUGF0aChwYXRoKSB8fCBwYXRoO1xuICAgICAgICB9LFxuICAgICAgICAocGF0aDogc3RyaW5nKSA9PiB7XG4gICAgICAgICAgcmV0dXJuIGFjY2Vzc01vZGVsLnJlYWRBbGwocGF0aCk7XG4gICAgICAgIH0sXG4gICAgICApO1xuICAgICAgcmVzb2x2ZSgpO1xuICAgIH0pO1xuICB9O1xufVxuXG4vKipcbiAqIEBpbnRlcm5hbCBidWlsZGVyXG4gKi9cbnR5cGUgQnVpbGRlciA9IHR5cHN0UmVuZGVyZXIuVHlwc3RSZW5kZXJlckJ1aWxkZXIgJiB0eXBzdENvbXBpbGVyLlR5cHN0Q29tcGlsZXJCdWlsZGVyO1xuXG4vKipcbiAqIEBpbnRlcm5hbCBidWlsZCBjb250ZXh0XG4gKi9cbmludGVyZmFjZSBJbml0Q29udGV4dCB7XG4gIHJlZjoge1xuICAgIHNldEZldGNoZXIoZmV0Y2hlcjogdHlwZW9mIGZldGNoKTogdm9pZDtcbiAgICBsb2FkRm9udHMoYnVpbGRlcjogQnVpbGRlciwgZm9udHM6IChzdHJpbmcgfCBVaW50OEFycmF5IHwgTGF6eUZvbnQpW10pOiBQcm9taXNlPHZvaWQ+O1xuICB9O1xuICBidWlsZGVyOiBCdWlsZGVyO1xuICBhbHJlYWR5U2V0QWNjZXNzTW9kZWw6IGFueTtcbn1cblxuLy8gdG9kbzogc2VhcmNoIGJyb3dzZXJcbi8vIHNlYXJjaGVyLnNlYXJjaF9icm93c2VyKCkuYXdhaXQ/O1xuIl19