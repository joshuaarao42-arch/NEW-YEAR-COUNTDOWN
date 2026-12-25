import { useStore } from '../state/store'

export const hand = () => { if (useStore.getState().started) document.body.style.cursor = 'pointer' }
export const unhand = () => { document.body.style.cursor = '' }
