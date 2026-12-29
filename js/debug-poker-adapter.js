"use strict";
// このページ専用のポーカー画面アダプタ。ゲーム本体のルールとCPU判断は変更しない。
globalThis.POKER_BATCH = {
    nodes: new Map(),
    node(id) {
        if (!this.nodes.has(id)) this.nodes.set(id, {
            value: "",
            checked: false,
            open: false,
            classList: {
                add() {},
                remove() {},
                toggle() {}
            },
            style: {
                setProperty() {}
            },
            querySelectorAll() {
                return []
            },
            querySelector() {
                return null
            },
            showModal() {
                this.open = true
            },
            close() {
                this.open = false
            }
        });
        return this.nodes.get(id)
    }
};