"use client"

import { Button } from "@/components/ui/button"
import { deleteSite } from "@/app/admin/actions"

interface DeleteSiteButtonProps {
  siteId: string
  siteName: string
}

export function DeleteSiteButton({ siteId, siteName }: DeleteSiteButtonProps) {
  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete the site "${siteName}"? This action cannot be undone and will remove all associated data.`)) {
      return
    }
    
    await deleteSite(siteId)
  }

  return (
    <Button 
      onClick={handleDelete}
      variant="ghost" 
      size="sm" 
      className="text-destructive hover:text-destructive"
    >
      Delete
    </Button>
  )
}
