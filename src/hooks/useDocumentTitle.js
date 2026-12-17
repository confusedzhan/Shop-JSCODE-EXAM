import { useEffect } from 'react'
import { SHOP_NAME } from '../lib/config.js'

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — ${SHOP_NAME}` : `${SHOP_NAME} — снаряжение для скалолазания`
  }, [title])
}
