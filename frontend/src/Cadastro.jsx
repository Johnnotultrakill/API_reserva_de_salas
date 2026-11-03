import { useState } from 'react'
import { api } from './api'

export default function Cadastro({ aoVoltar, aoCriar }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [erro, setErro] = useState('')

  async function cadastrar(evento) {
    evento.preventDefault()
    setErro('')

    if (senha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.')
      return
    }
    if (senha !== confirmar) {
      setErro('As senhas não são iguais.')
      return
    }

    try {
      const r = await api('POST', '/auth/registro', { nome, email, senha })
      if (r.ok) {
        aoCriar(email)
      } else {
        setErro(String(r.dados))
      }
    } catch {
      setErro('Falha de conexão: o servidor está rodando?')
    }
  }

  return (
    <div className="login-fundo">
      <form className="login-cartao" onSubmit={cadastrar}>
        <div className="login-topo">
          <h1>Criar conta</h1>
          <p>Preencha seus dados</p>
        </div>
        <div className="login-corpo">
          <label>
            Nome
            <input autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
          </label>
          <label>
            E-mail
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Senha (mínimo 6 caracteres)
            <input type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <label>
            Confirmar senha
            <input type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
          </label>
          <button className="botao" type="submit">Cadastrar</button>
          {erro && <p className="msg">{erro}</p>}
          <p className="troca">
            Já tem conta?{' '}
            <button type="button" className="link" onClick={aoVoltar}>Entrar</button>
          </p>
        </div>
      </form>
    </div>
  )
}
