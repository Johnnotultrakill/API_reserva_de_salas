import { useState } from 'react'
import { api } from './api'
import Cadastro from './Cadastro'

export default function Login({ aoEntrar }) {
  const [modo, setModo] = useState('login')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  if (modo === 'cadastro') {
    return (
      <Cadastro
        aoVoltar={() => setModo('login')}
        aoCriar={(emailNovo) => {
          setEmail(emailNovo)
          setSenha('')
          setErro('')
          setAviso('Conta criada! Entre com seu e-mail e senha.')
          setModo('login')
        }}
      />
    )
  }

  async function entrar(evento) {
    evento.preventDefault()
    setErro('')
    setAviso('')
    try {
      const r = await api('POST', '/auth/login', { email, senha })
      if (r.ok) {
        localStorage.setItem('token', r.dados.token)
        aoEntrar()
      } else {
        setErro(String(r.dados))
      }
    } catch {
      setErro('Falha de conexão: o servidor está rodando?')
    }
  }

  return (
    <div className="login-fundo">
      <form className="login-cartao" onSubmit={entrar}>
        <div className="login-topo">
          <h1>Reserva de Salas</h1>
          <p>Entre para continuar</p>
        </div>
        <div className="login-corpo">
          <label>
            E-mail
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Senha
            <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <button className="botao" type="submit">Entrar</button>
          {aviso && <p className="msg">{aviso}</p>}
          {erro && <p className="msg">{erro}</p>}
          <p className="troca">
            Não tem conta?{' '}
            <button type="button" className="link" onClick={() => setModo('cadastro')}>Criar conta</button>
          </p>
        </div>
      </form>
    </div>
  )
}

