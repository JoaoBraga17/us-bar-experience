
// ========================================
// LOCALIZA OS ELEMENTOS DA PÁGINA
// ========================================

const botaoComecar = document.getElementById("comecar");
const telaInicio = document.querySelector(".inicio");
const formulario = document.getElementById("formulario");
const botaoGerar = document.getElementById("gerarDrinks");
const mensagem = document.getElementById("mensagem");
const resultado = document.getElementById("resultado");

const numeroUSBar = "5534992750188";


// ========================================
// FUNÇÃO PARA CRIAR BOTÃO DE CONTATO
// ========================================

function adicionarBotaoContato(textoMensagem) {

    const botaoExistente = document.getElementById("contatoAlternativas");

    if (botaoExistente) {
        botaoExistente.remove();
    }

    const botao = document.createElement("button");

    botao.id = "contatoAlternativas";
    botao.type = "button";
    botao.classList.add("botao-trocar");
    botao.textContent = "Conversar com o US Bar pelo WhatsApp";

    botao.addEventListener("click", function() {

        const link =
            "https://wa.me/" + numeroUSBar +
            "?text=" + encodeURIComponent(textoMensagem);

        window.open(link, "_blank");

    });

    mensagem.appendChild(botao);
}


// ========================================
// ABRE O FORMULÁRIO
// ========================================

botaoComecar.addEventListener("click", function() {

    // Esconde a primeira tela e o cabeçalho
    telaInicio.hidden = true;
   //ocument.getElementById("cabecalho").hidden = true;

    // Mostra somente a segunda tela
    formulario.hidden = false;

    // Ativa o layout de tela inteira
    document.body.classList.add("experiencia-ativa");

});


// ========================================
// GERA AS SUGESTÕES DE DRINKS
// ========================================

botaoGerar.addEventListener("click", function() {

    // Captura os dados do cliente

    const nome = document.getElementById("nome").value.trim();
    const evento = document.getElementById("evento").value;
    const convidados = document.getElementById("convidados").value;
    const data = document.getElementById("dataEvento").value;

    // Captura as bases selecionadas

    const bases = document.querySelectorAll('input[name="base"]:checked');

    // Captura os sabores selecionados

    const sabores = document.querySelectorAll('input[name="sabor"]:checked');

    // Captura a preferência alcoólica

    const alcool = document.querySelector('input[name="alcool"]:checked');

    // Transforma as seleções em listas

    const listaBases = Array.from(bases).map(function(item) {
        return item.value;
    });

    const listaSabores = Array.from(sabores).map(function(item) {
        return item.value;
    });

    const tipoAlcool = alcool ? alcool.value : "";

    // Remove resultados e mensagens anteriores

    resultado.innerHTML = "";
    mensagem.textContent = "";

    // Valida os campos

    if (
        nome === "" ||
        evento === "" ||
        convidados === "" ||
        data === "" ||
        bases.length === 0 ||
        sabores.length === 0 ||
        alcool === null
    ) {

        mensagem.textContent = "Por favor, preencha todas as informações.";

        return;
    }

    mensagem.textContent =
        "Preferências recebidas! Vamos encontrar seus drinks, " + nome + ".";


    // ========================================
    // CALCULA A COMPATIBILIDADE DOS DRINKS
    // ========================================

    const elegiveis = drinks

        .filter(function(drink) {

            const combinaBase = drink.alcoolico
                ? listaBases.includes(drink.base)
                : true;

            const combinaAlcool =
                tipoAlcool === "ambos" ||
                (tipoAlcool === "alcoolico" && drink.alcoolico === true) ||
                (tipoAlcool === "sem_alcool" && drink.alcoolico === false);

            return drink.disponivel &&
                combinaBase &&
                combinaAlcool;

        })

        .map(function(drink) {

            const saboresCompativeis = drink.sabores.filter(function(sabor) {
                return listaSabores.includes(sabor);
            });

            return {
                ...drink,
                pontuacao: saboresCompativeis.length
            };

        })

        .filter(function(drink) {
            return drink.pontuacao > 0;
        })

        .sort(function(a, b) {
            return b.pontuacao - a.pontuacao;
        });


    // ========================================
    // CRIA OS GRUPOS DE BASES SELECIONADAS
    // ========================================

    const grupos = [];

    if (tipoAlcool === "sem_alcool") {

        grupos.push({
            base: "Sem álcool",

            drinks: elegiveis.filter(function(drink) {
                return drink.alcoolico === false;
            })
        });

    } else {

        // Um grupo para cada base escolhida

        listaBases.forEach(function(baseSelecionada) {

            grupos.push({
                base: baseSelecionada,

                drinks: elegiveis.filter(function(drink) {
                    return drink.alcoolico &&
                        drink.base === baseSelecionada;
                })
            });

        });

        // Se aceitar ambos, inclui os sem álcool

        if (tipoAlcool === "ambos") {

            grupos.push({
                base: "Sem álcool",

                drinks: elegiveis.filter(function(drink) {
                    return drink.alcoolico === false;
                })
            });

        }

    }


    // ========================================
    // DISTRIBUI AS SUGESTÕES ENTRE OS GRUPOS
    // ========================================

    const recomendados = [];

    const posicoes = grupos.map(function() {
        return 0;
    });

    while (recomendados.length < 5) {

        let encontrouDrink = false;

        grupos.forEach(function(grupo, indice) {

            const posicao = posicoes[indice];

            if (
                recomendados.length < 5 &&
                posicao < grupo.drinks.length
            ) {

                recomendados.push(grupo.drinks[posicao]);

                posicoes[indice]++;

                encontrouDrink = true;

            }

        });

        if (!encontrouDrink) {
            break;
        }

    }


    // ========================================
    // REGISTRA OS DRINKS QUE JÁ APARECERAM
    // ========================================

    const jaExibidos = new Set();

    recomendados.forEach(function(drink) {
        jaExibidos.add(drink.nome);
    });


    // ========================================
    // CRIA OS CARTÕES DE DRINKS
    // ========================================

    function criarCard(drink, indice) {

        const item = document.createElement("div");

        item.classList.add("card-drink");


        // Nome

        const titulo = document.createElement("h3");

        titulo.textContent = drink.nome;

        item.appendChild(titulo);


        // Base

        const base = document.createElement("p");

        base.textContent = "Base: " + drink.base;

        item.appendChild(base);


        // Descrição

        const descricao = document.createElement("p");

        descricao.textContent = drink.descricao;

        item.appendChild(descricao);


        // Versão sem álcool

        if (drink.versoes && drink.versoes.semAlcool && drink.alcoolico) {

            const badge = document.createElement("span");

            badge.classList.add("badge-drink");

            badge.textContent = "Versão sem álcool";

            item.appendChild(badge);

        }


        // Versão diet

        if (drink.versoes && drink.versoes.diet) {

            const badge = document.createElement("span");

            badge.classList.add("badge-drink");

            badge.textContent = "Versão diet";

            item.appendChild(badge);

        }


        // Alergênicos

        (drink.alergenicos || []).forEach(function(alergenico) {

            const badge = document.createElement("span");

            badge.classList.add("badge-drink");

            badge.textContent = "Contém " + alergenico;

            item.appendChild(badge);

        });


        // Características

        (drink.caracteristicas || []).forEach(function(caracteristica) {

            const badge = document.createElement("span");

            badge.classList.add("badge-drink");

            badge.textContent = caracteristica;

            item.appendChild(badge);

        });


        // Botão para trocar o drink

        const botaoTrocar = document.createElement("button");

        botaoTrocar.type = "button";

        botaoTrocar.classList.add("botao-trocar");

        botaoTrocar.textContent = "Não gostei, sugerir outro";


        botaoTrocar.addEventListener("click", function() {

            const drinkAtual = recomendados[indice];


            // Procura outra opção da mesma base e tipo

            const alternativas = elegiveis.filter(function(opcao) {

                return opcao.base === drinkAtual.base &&
                    opcao.alcoolico === drinkAtual.alcoolico &&
                    opcao.pontuacao > 0 &&
                    !jaExibidos.has(opcao.nome);

            });


            // Se não houver mais alternativas

            if (alternativas.length === 0) {

                mensagem.textContent =
                    "Você já conheceu todas as opções compatíveis com essa preferência. Nossa equipe pode ajudar a encontrar outras possibilidades!";

                adicionarBotaoContato(
                    "Olá, US Bar! Já explorei as sugestões do site e gostaria de conversar sobre outras possibilidades de drinks para meu evento."
                );

                return;

            }


            // Escolhe a alternativa mais compatível

            const novoDrink = alternativas[0];


            // Marca a nova opção como já exibida

            jaExibidos.add(novoDrink.nome);


            // Atualiza a lista de recomendações

            recomendados[indice] = novoDrink;


            // Substitui somente o cartão escolhido

            const novoCard = criarCard(novoDrink, indice);

            item.replaceWith(novoCard);


            mensagem.textContent =
                "Pronto! Encontramos outra sugestão para você.";

        });


        item.appendChild(botaoTrocar);

        return item;

    }


    // ========================================
    // EXIBE AS RECOMENDAÇÕES
    // ========================================

    recomendados.forEach(function(drink, indice) {

        resultado.appendChild(criarCard(drink, indice));

    });


    // ========================================
    // QUANDO NÃO HÁ RESULTADOS
    // ========================================

    if (recomendados.length === 0) {

        mensagem.textContent =
            "Ainda não encontramos uma combinação para suas preferências. Nossa equipe pode ajudar você a descobrir outras possibilidades!";

        adicionarBotaoContato(
            "Olá, US Bar! Preenchi o formulário de experiência, mas não encontrei drinks compatíveis com minhas preferências. Gostaria de ajuda para encontrar opções."
        );

    }


    // ========================================
    // ORGANIZA A PREFERÊNCIA ALCOÓLICA
    // ========================================

    let preferencia = "";

    if (tipoAlcool === "alcoolico") {

        preferencia = "Somente drinks alcoólicos";

    } else if (tipoAlcool === "sem_alcool") {

        preferencia = "Somente drinks sem álcool";

    } else {

        preferencia = "Drinks alcoólicos e sem álcool";

    }


    // ========================================
    // FORMATA A DATA
    // ========================================

    const dataFormatada = data.split("-").reverse().join("/");


    // ========================================
    // CRIA O BOTÃO DO WHATSAPP
    // ========================================

    const botaoWhatsApp = document.createElement("button");

    botaoWhatsApp.id = "whatsappUSBar";

    botaoWhatsApp.type = "button";

    botaoWhatsApp.textContent =
        "Enviar minha experiência para o US Bar";

    resultado.appendChild(botaoWhatsApp);


    // ========================================
    // ENVIA OS RESULTADOS PARA O WHATSAPP
    // ========================================

    botaoWhatsApp.addEventListener("click", function() {

        // Atualiza os nomes considerando as trocas realizadas

        const nomesDrinks = recomendados.map(function(drink) {
            return drink.nome;
        });


        const textoWhatsApp =

            "Olá, US Bar! Gostaria de conhecer melhor a experiência para meu evento.\n\n" +

            "*INFORMAÇÕES DO EVENTO*\n" +
            "Nome: " + nome + "\n" +
            "Evento: " + evento + "\n" +
            "Convidados: " + convidados + "\n" +
            "Data: " + dataFormatada + "\n\n" +

            "*MINHAS PREFERÊNCIAS*\n" +
            "Bases: " + listaBases.join(", ") + "\n" +
            "Sabores: " + listaSabores.join(", ") + "\n" +
            "Preferência: " + preferencia + "\n\n" +

            "*DRINKS RECOMENDADOS*\n" +

            (nomesDrinks.length > 0
                ? nomesDrinks.join("\n")
                : "Nenhum drink compatível encontrado.") +

            "\n\nGostaria de conversar sobre essas opções!";


        const linkWhatsApp =

            "https://wa.me/" + numeroUSBar +
            "?text=" + encodeURIComponent(textoWhatsApp);


        window.open(linkWhatsApp, "_blank");

    });

});
