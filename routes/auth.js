

const express = require('express');
//fornece o router do express.js
const bcrypt = require('bcrypt');
//Traz o bcrypt, biblioteca que transforma senhas em hash e compara senha com hash
const jwt = require('jsonwebtoken');
//Traz a biblioteca que cria e valida tokens JWT.
const db = require('../banco');
//Traz a conexão com o banco, exportada pelo banco.js. O ../ sobe uma pasta, porque este arquivo está dentro de routes/.


const router = express.Router();
//organiza as rotas que serão usadas pelo sevidor express

router.post('/registro', async(req, res)=>{
    //Quando alguém enviar uma requisição POST para a rota /registro, execute esta função assíncrona, recebendo os dados da requisição e permitindo enviar uma resposta.
    const {nome, email, senha} = req.body;
    //coloca as variáveis no req.body

    const nomeLimpo = String(nome || "").trim();
    const emailLimpo = String(email || "").trim().toLowerCase();
    //limpa os dados nomelimpo e emailLimpo, tira os espaços das pontas e deixa o email em minúsculo para não haver contas duplas
    
    if (!nomeLimpo || !emailLimpo || !senha) {
        return res.status(400).send("Nome, e-mail e senha são obrigatórios");
    }
    //Se faltar alguma informação ele manda esse erro
    if (String(senha).length < 6) {
        return res.status(400).send("A senha deve ter pelo menos 6 caracteres");
    }//se a senha tiver menos de 6 caracteres ele manda essa mensagem


    try {
    const senha_hash = await bcrypt.hash(String(senha), 10);
    //gera o hash com o custo 10(transforma 10 vezes) e usa o await para esperar o resultado

    db.run(
        "INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)",
        //insere o usuário no banco 
        [nomeLimpo, emailLimpo, senha_hash],
        function (erro) {
            if (erro) {
                if (erro.message.includes("UNIQUE")) {
                    return res.status(409).send("E-mail já cadastrado");
                    //Se o banco recusou o insert e a mensagem tem unique ele passa a mensagem acima 
                }
                return res.status(500).send("Erro ao cadastrar usuário");
                //se der qualquer outro erro no banco ele dá o erro acima 
            }
            res.status(201).json({ id: this.lastID, nome: nomeLimpo, email: emailLimpo });
            //Essa mensagem significa que deu certo e que o id gerado pelo banco, o nome e o e-mail. A resposta nunca devolve a senha nem o hash.
        }
    );
} catch (erro) {
    res.status(500).send("Erro ao cadastrar usuário");
    //Se o bcrypt.hash falhar ele dá esse erro
}

});

router.post('/login', (req, res) => {
    const { email, senha } = req.body;
    //A rota post em auth/logi. Pega e-mails e senhas enviados

    const emailLimpo = String(email || "").trim().toLowerCase();
    if (!emailLimpo || !senha) {
        return res.status(400).send("Informe e-mail e senha");
        //Padroniza o e-mail do mesmo jeito que o cadastrom se faltar email ou senha ele passa essa mensagem que está faltando  
    }
    db.get(
        "select * from usuarios where email = ?",
        [emailLimpo],
        async (erro, usuario) => {
            //busca o usuário com esse email. O db.get devolve a linha do banco de dados
            if (erro) {
                console.error("Erro no banco:", erro.message); 
                return res.status(500).send("Erro ao fazer login");
                //Erro no banco 
            }
            if (!usuario) {
                return res.status(401).send("E-mail ou senha inválidos");
                //Erro se o e-mail ou a senha forem inválidos
            }

            try {
                const senhaCorreta = await bcrypt.compare(String(senha), usuario.senha_hash);
                //compara a senha inserida com hash salvo
                if (!senhaCorreta) {
                    return res.status(401).send("E-mail ou senha inválidos");
                    //se não for a correta dá esse erro 
                }

                const token = jwt.sign(
                    { id: usuario.id, email: usuario.email, perfil: usuario.perfil },
                    process.env.JWT_SECRET,
                    { expiresIn: '2h' }
                );
                //cria o token, são três argumentos. O payload(os dados que vão dentro), o segredo(process.env.JWT_SECRET) e as opções(O que faz o o token vencer em 2 horas)

                res.json({ token });
                //Devolve o token
            } catch (erro) {
                console.error("Erro no login:", erro.message);      
                res.status(500).send("Erro ao fazer login");
                //Se o compare ou o sign falhar registra o erro no terminal e responde 500
            }
        }
    );
});
module.exports = router;