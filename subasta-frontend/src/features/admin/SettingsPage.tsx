import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { request } from '../../api/client'
import { Button, Card, Field, Input, PageTitle } from '../../components/ui'
import { UsersPage } from './UsersPage'

export function SettingsPage({ notify }: { notify: (message: string) => void }) {
  const q = useQuery({
    queryKey: ['settings'],
    queryFn: () => request<Record<string, string>>('/admin/settings'),
  })
  const [values, setValues] = useState<Record<string, string>>({})

  useEffect(() => {
    if (q.data) setValues(q.data)
  }, [q.data])

  const save = useMutation({
    mutationFn: () => request('/admin/settings', { method: 'PATCH', body: values }),
    onSuccess: () => notify('Configuración guardada.'),
    onError: e => notify(e instanceof Error ? e.message : 'Error'),
  })

  return (
    <div className="grid gap-6">
      <PageTitle title="Configuración global" subtitle="Parámetros operativos de SUBASTA." />

      <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Parámetros del sistema</h2>
        </div>

        {Object.entries(values).map(([key, value]) => (
          <Field key={key} label={key} htmlFor={`setting-${key}`}>
            <Input
              id={`setting-${key}`}
              className="font-mono"
              value={value}
              onChange={e => setValues({ ...values, [key]: e.target.value })}
            />
          </Field>
        ))}

        <div className="flex justify-end sm:col-span-2">
          <Button onClick={() => save.mutate()}>
            <Check className="h-4 w-4" />
            Guardar configuración
          </Button>
        </div>
      </Card>

      <UsersPage notify={notify} />
    </div>
  )
}

