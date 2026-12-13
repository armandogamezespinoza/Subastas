import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { clsx } from 'clsx'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../lib/utils'
const buttonVariants = cva('inline-flex items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50', { variants: { variant: { primary: 'bg-blue-900 text-white hover:bg-blue-700', secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100', ghost: 'bg-transparent text-slate-700 hover:bg-slate-100', danger: 'bg-red-600 text-white hover:bg-red-700' } }, defaultVariants: { variant: 'primary' } })
export function Button({ className, variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) { return <button className={cn('button', `button-${variant}`, buttonVariants({ variant }), className)} {...props} /> }
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={clsx('card', className)} {...props} /> }
export function Input({ inputRef, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { inputRef?: (element: HTMLInputElement | null) => void }) { return <input ref={inputRef} {...props} className={cn('input', className)} /> }
export function Label({ children, ...props }: { children: ReactNode; htmlFor?: string; className?: string }) { return <label className={clsx('label', props.className)} htmlFor={props.htmlFor}>{children}</label> }
export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'green' | 'amber' | 'red' | 'slate' }) { return <span className={`badge badge-${tone}`}>{children}</span> }
export function PageTitle({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) { return <div className="page-title"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div> }
export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) { return <div className="field"><span className="label">{label}</span>{children}{error && <small className="error-text">{error}</small>}</div> }
